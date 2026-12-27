-- Tusk and Turtle product table. Run once in the Supabase SQL Editor.
create table public.products (
  sku text primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  category text not null check (category in ('home-kitchen','kitchen','cleaning','home-decor','puja','personal-care','pet','bags')),
  price integer check (price > 0),
  image_url text,
  description text not null default '',
  featured boolean not null default false,
  sort_order integer not null default 0
);

-- Visitors can read, nobody can write with the public key.
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
create policy "public read" on public.products for select to anon, authenticated using (true);

insert into public.products (sku,slug,name,category,price,image_url,description,featured,sort_order) values
('TT-001','brass-diya','Brass Diya','home-kitchen',349,null,'',true,1),
('TT-002','copper-ball','Copper Ball','home-kitchen',199,null,'',false,2),
('TT-003','akhand-diya','Akhand Diya','home-kitchen',849,null,'',false,3),
('TT-004','soup-spoon','Soup Spoon','kitchen',499,null,'',false,4),
('TT-005','combo-spoon','Combo Spoon','kitchen',230,null,'',false,5),
('TT-006','wooden-utensil-brush','Wooden Utensil Brush','cleaning',789,null,'',true,6),
('TT-007','loban-daan','Loban Daan','home-decor',299,null,'',true,7),
('TT-008','kids-mini-hair-brush','Kids Mini Hair Brush','personal-care',316,null,'',false,8),
('TT-009','cat-hair-brush','Cat Hair Brush','pet',249,null,'',false,9),
('TT-010','scrubber-with-handle','Scrubber with Handle','cleaning',335,null,'',false,10),
('TT-011','reusable-wipes','Reusable Wipes','cleaning',235,null,'',false,11),
('TT-012','measuring-jar','Measuring Jar','kitchen',649,null,'',false,12),
('TT-013','carafe','Carafe','kitchen',849,null,'',true,13),
('TT-014','cross-shoulder-moon-bag','Cross Shoulder Moon Bag','bags',549,null,'',true,14),
('TT-015','cat-bag','Cat Bag','bags',1799,null,'',false,15),
('TT-016','glass-straw-set','Glass Straw Set','kitchen',299,null,'',false,16),
('TT-017','brown-massager','Brown Massager','personal-care',335,null,'',true,17),
('TT-018','wooden-back-scrubber','Wooden Back Scrubber','personal-care',249,null,'',false,18),
('TT-019','lava-pumice-stone','Lava Pumice Stone','personal-care',299,null,'',false,19),
('TT-020','pu-cross-body-bag-unisex','PU Cross Body Bag (Unisex)','bags',999,null,'',false,20),
('TT-021','insulated-lunch-bag','Insulated Lunch Bag','kitchen',null,null,'',false,21),
('TT-022','candy-jar','Candy Jar','kitchen',649,null,'',false,22),
('TT-023','dessert-soup-spoon','Dessert Soup Spoon','kitchen',null,null,'',false,23),
('TT-024','lion-whiskey-glass','Lion Whiskey Glass','kitchen',999,null,'',false,24),
('TT-025','utensil-brush-with-handle','Utensil Brush with Handle','cleaning',335,null,'',false,25),
('TT-026','beard-brush-stiff-bristle','Beard Brush (Stiff Bristle)','personal-care',null,null,'',false,26),
('TT-027','white-massager','White Massager','personal-care',335,null,'',false,27),
('TT-028','loota','Loota','puja',null,null,'',false,28),
('TT-029','noodle-spoon','Noodle Spoon','kitchen',null,null,'',false,29);