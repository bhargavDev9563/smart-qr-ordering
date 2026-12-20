-- =============================================================================
-- Smart Order RESTAURANT (Vadodara, Gujarat)
-- Restaurant QR Ordering System  Complete Supabase SQL Schema + Dummy Data
-- =============================================================================
-- How to use:
-- 1. Open Supabase Dashboard -> SQL Editor -> New Query
-- 2. Paste this entire file and click "Run"
-- 3. For Owner Dashboard Auth: Authentication -> Users -> Add User
--    Email: owner@gmail.com | Password: password (auto-confirm user checked)
-- =============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Drop existing tables cleanly if re-running seed (CAUTION in production!)
drop table if exists public.staff_calls cascade;
drop table if exists public.order_items cascade;
drop table if exists public.orders cascade;
drop table if exists public.menu_items cascade;
drop table if exists public.tables cascade;
drop table if exists public.restaurants cascade;

-- -----------------------------------------------------------------------------
-- 1. RESTAURANTS
-- -----------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  phone text default '+91 265 234 5678',
  gst_percent numeric(5, 2) not null default 5.00,
  upi_id text not null default 'demorestaurant@upi',
  google_review_url text default 'https://g.page/r/shree-krishna-restaurant-vadodara/review',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. TABLES (Table 1 to Table 12)
-- -----------------------------------------------------------------------------
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  table_number integer not null unique,
  qr_code text not null,
  status text not null default 'free'
    check (status in ('free', 'occupied', 'bill_pending')),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. MENU ITEMS
-- -----------------------------------------------------------------------------
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  category text not null
    check (category in ('Starter', 'Main Course', 'Breads', 'Rice', 'Drinks', 'Dessert')),
  image text not null default '',
  is_veg boolean not null default true check (is_veg = true),
  spicy_level integer not null default 1 check (spicy_level between 0 and 3),
  is_available boolean not null default true,
  stock integer not null default 20 check (stock >= 0),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. ORDERS
-- -----------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  status text not null default 'new'
    check (status in ('new', 'preparing', 'ready', 'served')),
  subtotal numeric(10, 2) not null default 0,
  gst_amount numeric(10, 2) not null default 0,
  total numeric(10, 2) not null default 0,
  payment_method text
    check (payment_method in ('upi', 'card', 'cash') or payment_method is null),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  preparing_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  paid_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 5. ORDER ITEMS
-- -----------------------------------------------------------------------------
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  unit_price numeric(10, 2) not null,
  qty integer not null check (qty > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. STAFF CALLS
-- -----------------------------------------------------------------------------
create table public.staff_calls (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables(id) on delete cascade,
  reason text not null default 'Needs assistance',
  status text not null default 'open'
    check (status in ('open', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- -----------------------------------------------------------------------------
-- INDEXES FOR FAST QUERIES
-- -----------------------------------------------------------------------------
create index idx_orders_table_id on public.orders(table_id);
create index idx_orders_status on public.orders(status);
create index idx_orders_created_at on public.orders(created_at desc);
create index idx_order_items_order_id on public.order_items(order_id);
create index idx_staff_calls_status on public.staff_calls(status);
create index idx_menu_items_category on public.menu_items(category);

-- -----------------------------------------------------------------------------
-- HELPER RPC: ATOMIC STOCK DECREMENT
-- -----------------------------------------------------------------------------
create or replace function public.decrement_item_stock(p_item_id uuid, p_qty integer)
returns void
language plpgsql
security definer
as $$
begin
  update public.menu_items
  set stock = greatest(0, stock - p_qty),
      is_available = case when greatest(0, stock - p_qty) = 0 then false else is_available end
  where id = p_item_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- TRIGGER: AUTO-UPDATE tables.updated_at
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_tables_updated_at
before update on public.tables
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- ENABLE SUPABASE REALTIME
-- -----------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.staff_calls;
alter publication supabase_realtime add table public.tables;
alter publication supabase_realtime add table public.menu_items;

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- Note: Permissive policies allow guest QR ordering, KDS, and PIN-based Staff
-- app to work directly with the anon key. For strict production hardening,
-- proxy staff/kitchen mutations through Next.js API routes with service_role.
-- -----------------------------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.tables enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.staff_calls enable row level security;

create policy "Public read restaurants" on public.restaurants for select using (true);
create policy "Public read tables" on public.tables for select using (true);
create policy "Public update tables" on public.tables for update using (true);

create policy "Public read menu_items" on public.menu_items for select using (true);
create policy "Manage menu_items" on public.menu_items for all using (true) with check (true);

create policy "Read orders" on public.orders for select using (true);
create policy "Insert orders" on public.orders for insert with check (true);
create policy "Update orders" on public.orders for update using (true);

create policy "Read order_items" on public.order_items for select using (true);
create policy "Insert order_items" on public.order_items for insert with check (true);

create policy "Read staff_calls" on public.staff_calls for select using (true);
create policy "Insert staff_calls" on public.staff_calls for insert with check (true);
create policy "Update staff_calls" on public.staff_calls for update using (true);

-- =============================================================================
-- DUMMY DATA SEED
-- =============================================================================

-- 1. Restaurant
insert into public.restaurants (id, name, address, phone, gst_percent, upi_id, google_review_url)
values (
  '11111111-1111-1111-1111-111111111111',
  'Smart Order Restaurant',
  'Alkapuri Main Road, Vadodara, Gujarat 390007',
  '+91 265 234 5678',
  5.00,
  'demorestaurant@upi',
  'https://g.page/r/shree-krishna-restaurant-vadodara/review'
);

-- 2. 12 Tables (Table 1 to Table 12)
insert into public.tables (restaurant_id, table_number, qr_code, status)
select
  '11111111-1111-1111-1111-111111111111',
  gs,
  '/table/' || gs,
  case
    when gs in (2, 7) then 'occupied'
    when gs = 4 then 'bill_pending'
    else 'free'
  end
from generate_series(1, 12) as gs;

-- 3. 25 Indian Vegetarian Menu Items (Real Rs. prices, Unsplash images)
-- Note: A few items intentionally have stock < 5 so Stock Alert triggers immediately.
insert into public.menu_items (restaurant_id, name, description, price, category, image, is_veg, spicy_level, is_available, stock)
values
  -- STARTERS (6)
  (
    '11111111-1111-1111-1111-111111111111',
    'Paneer Tikka Angara',
    'Char-grilled cottage cheese cubes marinated in hung curd, Kashmiri chilli and roasted cumin.',
    280, 'Starter',
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 22
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Hara Bhara Kebab',
    'Crispy spinach, green peas and potato patties stuffed with cashew and mild aromatic spices.',
    220, 'Starter',
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop&q=80',
    true, 1, true, 18
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Crispy Veg Manchurian',
    'Golden vegetable dumplings tossed in tangy Indo-Chinese garlic soy glaze.',
    210, 'Starter',
    'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 16
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Tandoori Gobi Tikka',
    'Smoky cauliflower florets marinated in yogurt and spices, roasted in a clay oven.',
    340, 'Starter',
    'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 14
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Samosa Chaat Platter',
    'Crushed punjabi samosas layered with spiced chickpeas, sweet tamarind and chilled curd.',
    160, 'Starter',
    'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 4
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Malai Paneer Tikka',
    'Paneer cubes marinated in fresh cream, cardamom and white pepper, then grilled.',
    360, 'Starter',
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80',
    true, 1, true, 11
  ),

  -- MAIN COURSE (6)
  (
    '11111111-1111-1111-1111-111111111111',
    'Paneer Butter Masala',
    'Soft paneer simmered in velvety tomato-cashew butter gravy finished with kasuri methi.',
    310, 'Main Course',
    'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80',
    true, 1, true, 25
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Dal Makhani',
    'Black urad lentils slow-cooked for 18 hours with butter, cream and smoked charcoal aroma.',
    260, 'Main Course',
    'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800&auto=format&fit=crop&q=80',
    true, 1, true, 20
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Kadhai Paneer',
    'Cottage cheese, capsicum and onions tossed in freshly pounded coriander and red chilli masala.',
    320, 'Main Course',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80',
    true, 3, true, 18
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Paneer Makhani',
    'Paneer simmered in rich spiced makhani tomato gravy with butter and cream.',
    390, 'Main Course',
    'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 15
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Veg Kolhapuri',
    'Seasonal vegetables cooked in fiery Kolhapuri roasted coconut and sesame gravy.',
    270, 'Main Course',
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80',
    true, 3, true, 14
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Kashmiri Dum Aloo',
    'Baby potatoes slow-cooked in a Kashmiri-style gravy with fennel and warming spices.',
    420, 'Main Course',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80',
    true, 3, true, 3
  ),

  -- BREADS (4)
  (
    '11111111-1111-1111-1111-111111111111',
    'Garlic Butter Naan',
    'Fluffy tandoor-baked refined flour flatbread brushed with roasted garlic and desi ghee.',
    75, 'Breads',
    'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 40
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Tandoori Butter Roti',
    'Whole wheat flatbread crisped inside the clay oven and glazed with butter.',
    40, 'Breads',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 60
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Cheese Chilli Kulcha',
    'Stuffed tandoori kulcha loaded with melted mozzarella, green chillies and fresh cilantro.',
    120, 'Breads',
    'https://images.unsplash.com/photo-1628294895950-9805252327bc?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 18
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Laccha Paratha',
    'Multi-layered flaky whole wheat flatbread toasted with clarified butter.',
    65, 'Breads',
    'https://images.unsplash.com/photo-1610057099431-d73a1c9d2f2f?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 30
  ),

  -- RICE (3)
  (
    '11111111-1111-1111-1111-111111111111',
    'Hyderabadi Veg Dum Biryani',
    'Fragrant long-grain basmati rice layered with spiced veggies, saffron milk and fried onions.',
    290, 'Rice',
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 19
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Paneer Tikka Biryani',
    'Slow-sealed basmati biryani layered with paneer tikka, mint, saffron and fried onions.',
    370, 'Rice',
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80',
    true, 2, true, 12
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Jeera Basmati Rice',
    'Steamed aged basmati rice tempered with golden cumin seeds and ghee.',
    160, 'Rice',
    'https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 35
  ),

  -- DRINKS (3)
  (
    '11111111-1111-1111-1111-111111111111',
    'Kesar Mango Lassi',
    'Thick chilled yogurt smoothie blended with Ratnagiri Alphonso pulp and saffron strands.',
    130, 'Drinks',
    'https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 24
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Masala Chaas (Buttermilk)',
    'Refreshing Vadodara-style spiced buttermilk infused with roasted jeera, mint and rock salt.',
    55, 'Drinks',
    'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=800&auto=format&fit=crop&q=80',
    true, 1, true, 45
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Fresh Lime Soda',
    'Zesty lemon fizz served sweet, salted or mixed with crushed ice and mint.',
    85, 'Drinks',
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 30
  ),

  -- DESSERTS (3)
  (
    '11111111-1111-1111-1111-111111111111',
    'Gulab Jamun with Rabri',
    'Warm khoya dumplings soaked in rose-cardamom syrup topped with creamy saffron rabri.',
    150, 'Dessert',
    'https://images.unsplash.com/photo-1666190094762-25f2c2718f09?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 2
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Kesar Pista Kulfi',
    'Traditional slow-reduced malai kulfi studded with Iranian pistachios and saffron.',
    120, 'Dessert',
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 16
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'Rasmalai Royal',
    'Feather-light chenna discs bathed in chilled cardamom-saffron sweetened milk.',
    170, 'Dessert',
    'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&auto=format&fit=crop&q=80',
    true, 0, true, 10
  );

-- 4. Sample Orders (for live KDS, Staff, and 7-day Dashboard charts)
do $$
declare
  t2 uuid;
  t4 uuid;
  t7 uuid;
  t1 uuid;
  o_new uuid;
  o_prep uuid;
  o_bill uuid;
  o_hist uuid;
  m_paneer uuid;
  m_naan uuid;
  m_lassi uuid;
  m_biryani uuid;
  m_paneer_makhani uuid;
  m_tikka uuid;
  d integer;
begin
  select id into t1 from public.tables where table_number = 1;
  select id into t2 from public.tables where table_number = 2;
  select id into t4 from public.tables where table_number = 4;
  select id into t7 from public.tables where table_number = 7;

  select id into m_paneer from public.menu_items where name = 'Paneer Butter Masala';
  select id into m_naan from public.menu_items where name = 'Garlic Butter Naan';
  select id into m_lassi from public.menu_items where name = 'Kesar Mango Lassi';
  select id into m_biryani from public.menu_items where name = 'Hyderabadi Veg Dum Biryani';
  select id into m_paneer_makhani from public.menu_items where name = 'Paneer Makhani';
  select id into m_tikka from public.menu_items where name = 'Paneer Tikka Angara';

  -- Live NEW Order on Table 7 (Rs.620 approx with GST)
  insert into public.orders (restaurant_id, table_id, status, subtotal, gst_amount, total, payment_status, created_at)
  values ('11111111-1111-1111-1111-111111111111', t7, 'new', 590, 29.50, 619.50, 'pending', now() - interval '3 minutes')
  returning id into o_new;

  insert into public.order_items (order_id, menu_item_id, item_name, unit_price, qty, note) values
    (o_new, m_paneer, 'Paneer Butter Masala', 310, 1, 'Less Spicy, Jain style'),
    (o_new, m_naan, 'Garlic Butter Naan', 75, 2, 'Extra crispy'),
    (o_new, m_lassi, 'Kesar Mango Lassi', 130, 1, '');

  -- Live PREPARING Order on Table 2
  insert into public.orders (restaurant_id, table_id, status, subtotal, gst_amount, total, payment_status, created_at, preparing_at)
  values ('11111111-1111-1111-1111-111111111111', t2, 'preparing', 680, 34, 714, 'pending', now() - interval '9 minutes', now() - interval '6 minutes')
  returning id into o_prep;

  insert into public.order_items (order_id, menu_item_id, item_name, unit_price, qty, note) values
    (o_prep, m_paneer_makhani, 'Paneer Makhani', 390, 1, 'Medium spicy'),
    (o_prep, m_biryani, 'Hyderabadi Veg Dum Biryani', 290, 1, '');

  -- Bill Pending Order on Table 4 (READY & awaiting Cash payment)
  insert into public.orders (restaurant_id, table_id, status, subtotal, gst_amount, total, payment_method, payment_status, created_at, preparing_at, ready_at, served_at)
  values ('11111111-1111-1111-1111-111111111111', t4, 'served', 560, 28, 588, 'cash', 'pending', now() - interval '25 minutes', now() - interval '22 minutes', now() - interval '12 minutes', now() - interval '10 minutes')
  returning id into o_bill;

  insert into public.order_items (order_id, menu_item_id, item_name, unit_price, qty, note) values
    (o_bill, m_tikka, 'Paneer Tikka Angara', 280, 2, 'Extra mint chutney');

  -- Historical paid orders across last 6 days for Sales Chart + Top Items
  for d in 1..6 loop
    insert into public.orders (
      restaurant_id, table_id, status, subtotal, gst_amount, total,
      payment_method, payment_status, created_at, preparing_at, ready_at, served_at, paid_at
    ) values (
      '11111111-1111-1111-1111-111111111111',
      t1,
      'served',
      1000 + (d * 340),
      round(((1000 + (d * 340)) * 0.05)::numeric, 2),
      round(((1000 + (d * 340)) * 1.05)::numeric, 2),
      case when d % 2 = 0 then 'upi' else 'card' end,
      'paid',
      now() - (d || ' days')::interval,
      now() - (d || ' days')::interval + interval '2 minutes',
      now() - (d || ' days')::interval + interval '14 minutes',
      now() - (d || ' days')::interval + interval '16 minutes',
      now() - (d || ' days')::interval + interval '35 minutes'
    ) returning id into o_hist;

    insert into public.order_items (order_id, menu_item_id, item_name, unit_price, qty, note) values
      (o_hist, m_paneer, 'Paneer Butter Masala', 310, 2, ''),
      (o_hist, m_naan, 'Garlic Butter Naan', 75, 4, ''),
      (o_hist, m_biryani, 'Hyderabadi Veg Dum Biryani', 290, 1, '');
  end loop;

  -- Sample Staff Call on Table 7
  insert into public.staff_calls (table_id, reason, status, created_at)
  values (t7, 'Need extra plates & water', 'open', now() - interval '2 minutes');
end $$;
