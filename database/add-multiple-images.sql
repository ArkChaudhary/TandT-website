-- Run once in the Supabase SQL Editor: lets each product hold several photos.
alter table public.products add column if not exists images text[] not null default '{}';
update public.products set images = array[image_url]
  where image_url is not null and image_url <> '' and images = '{}';
