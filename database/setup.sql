-- Tusk and Turtle: complete Supabase setup.
-- BEFORE RUNNING: create the client's login (Authentication > Users > Add user),
-- then put that email in place of CLIENT_EMAIL_HERE near the bottom.
-- Paste the whole file into the SQL Editor and click Run. Safe to run again.

begin;

-- 1. Products table
create table if not exists public.products (
  sku text primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  category text not null check (category ~ '^[a-z0-9-]+$'),
  price integer check (price > 0),
  image_url text,
  description text not null default '',
  featured boolean not null default false,
  sort_order integer not null default 0
);

-- Several photos per product (image_url holds the first one)
alter table public.products add column if not exists images text[] not null default '{}';

-- Allow new categories, even if database/products.sql was run earlier
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check check (category ~ '^[a-z0-9-]+$');

-- 2. Who is allowed to edit (not readable through the website's API)
create schema if not exists private;
create table if not exists private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- 3. Product permissions: everyone reads, only the admin writes
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "public read" on public.products;
create policy "public read" on public.products
  for select to anon, authenticated using (true);

drop policy if exists "admin insert" on public.products;
create policy "admin insert" on public.products
  for insert to authenticated with check (private.is_admin());

drop policy if exists "admin update" on public.products;
create policy "admin update" on public.products
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists "admin delete" on public.products;
create policy "admin delete" on public.products
  for delete to authenticated using (private.is_admin());

-- 4. Photo storage (public to view, only the admin can change)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "admin read images" on storage.objects;
create policy "admin read images" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and private.is_admin());

drop policy if exists "admin add images" on storage.objects;
create policy "admin add images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and private.is_admin());

drop policy if exists "admin change images" on storage.objects;
create policy "admin change images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and private.is_admin())
  with check (bucket_id = 'product-images' and private.is_admin());

drop policy if exists "admin delete images" on storage.objects;
create policy "admin delete images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and private.is_admin());

-- 5. Make the client an admin
do $$
declare
  admin_email text := 'CLIENT_EMAIL_HERE';
begin
  insert into private.admins (user_id)
  select id from auth.users where lower(email) = lower(admin_email)
  on conflict do nothing;

  if not exists (
    select 1 from private.admins a join auth.users u on u.id = a.user_id
    where lower(u.email) = lower(admin_email)
  ) then
    raise exception 'No login found for %. Create the user first, then run this again.', admin_email;
  end if;
end $$;

-- 6. Starting products (only added when the table is empty)
insert into public.products (sku,slug,name,category,price,featured,sort_order)
select * from (values
('TT-001','brass-diya','Brass Diya','home-kitchen',349,true,1),
('TT-002','copper-ball','Copper Ball','home-kitchen',199,false,2),
('TT-003','akhand-diya','Akhand Diya','home-kitchen',849,false,3),
('TT-004','soup-spoon','Soup Spoon','kitchen',499,false,4),
('TT-005','combo-spoon','Combo Spoon','kitchen',230,false,5),
('TT-006','wooden-utensil-brush','Wooden Utensil Brush','cleaning',789,true,6),
('TT-007','loban-daan','Loban Daan','home-decor',299,true,7),
('TT-008','kids-mini-hair-brush','Kids Mini Hair Brush','personal-care',316,false,8),
('TT-009','cat-hair-brush','Cat Hair Brush','pet',249,false,9),
('TT-010','scrubber-with-handle','Scrubber with Handle','cleaning',335,false,10),
('TT-011','reusable-wipes','Reusable Wipes','cleaning',235,false,11),
('TT-012','measuring-jar','Measuring Jar','kitchen',649,false,12),
('TT-013','carafe','Carafe','kitchen',849,true,13),
('TT-014','cross-shoulder-moon-bag','Cross Shoulder Moon Bag','bags',549,true,14),
('TT-015','cat-bag','Cat Bag','bags',1799,false,15),
('TT-016','glass-straw-set','Glass Straw Set','kitchen',299,false,16),
('TT-017','brown-massager','Brown Massager','personal-care',335,true,17),
('TT-018','wooden-back-scrubber','Wooden Back Scrubber','personal-care',249,false,18),
('TT-019','lava-pumice-stone','Lava Pumice Stone','personal-care',299,false,19),
('TT-020','pu-cross-body-bag-unisex','PU Cross Body Bag (Unisex)','bags',999,false,20),
('TT-021','insulated-lunch-bag','Insulated Lunch Bag','kitchen',null,false,21),
('TT-022','candy-jar','Candy Jar','kitchen',649,false,22),
('TT-023','dessert-soup-spoon','Dessert Soup Spoon','kitchen',null,false,23),
('TT-024','lion-whiskey-glass','Lion Whiskey Glass','kitchen',999,false,24),
('TT-025','utensil-brush-with-handle','Utensil Brush with Handle','cleaning',335,false,25),
('TT-026','beard-brush-stiff-bristle','Beard Brush (Stiff Bristle)','personal-care',null,false,26),
('TT-027','white-massager','White Massager','personal-care',335,false,27),
('TT-028','loota','Loota','puja',null,false,28),
('TT-029','noodle-spoon','Noodle Spoon','kitchen',null,false,29)
) as seed(sku,slug,name,category,price,featured,sort_order)
where not exists (select 1 from public.products);

commit;
