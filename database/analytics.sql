-- Run once in the Supabase SQL Editor. Safe to run again.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor uuid not null,
  session uuid not null,
  name text not null check (name ~ '^[a-z_]{1,40}$'),
  product text check (length(product) <= 80),
  detail text check (length(detail) <= 120),
  path text check (length(path) <= 200),
  source text check (length(source) <= 120),
  device text check (device in ('mobile','tablet','desktop'))
);
-- Anonymous counts (visitors who did not accept) have no visitor or session.
alter table public.events alter column visitor drop not null;
alter table public.events alter column session drop not null;
create index if not exists events_at on public.events (at);
create index if not exists events_visitor on public.events (visitor, at);

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select on public.events to authenticated;
drop policy if exists "admin reads events" on public.events;
create policy "admin reads events" on public.events
  for select to authenticated using (private.is_admin());

-- The only way the public can write. Extra events are silently dropped.
create or replace function public.track(
  p_visitor uuid, p_session uuid, p_name text, p_product text, p_detail text,
  p_path text, p_source text, p_device text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.events
      where visitor = p_visitor and at > now() - interval '1 minute') >= 60
  or (select count(*) from public.events
      where at > now() - interval '1 minute') >= 2000 then
    return;
  end if;
  -- Without a visitor ID, keep nothing that could describe the person or what they typed.
  if p_visitor is null then
    p_session := null;
    p_source := null;
    p_device := null;
    if p_name <> 'category' then p_detail := null; end if;
  end if;
  insert into public.events (visitor, session, name, product, detail, path, source, device)
  values (p_visitor, p_session, p_name, p_product, p_detail, p_path, p_source, p_device);
end $$;
revoke all on function public.track from public;
grant execute on function public.track to anon, authenticated;

-- Delete events older than 13 months, every night.
create extension if not exists pg_cron;
select cron.schedule('delete-old-events', '0 3 * * *',
  $$delete from public.events where at < now() - interval '13 months'$$);

-- Example report: interest per product, last 30 days
-- select product,
--   count(*) filter (where name='page_view') as views,
--   count(*) filter (where name='add_enquiry') as added
-- from public.events where product is not null and at > now() - interval '30 days'
-- group by product order by views desc;
