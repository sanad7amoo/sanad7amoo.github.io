-- ============================================================
-- سند — جداول «قابل للتخصيص»: مجموعات الخيارات، الإضافات، «تُطلب معًا»،
-- وخيارات الطلب المحفوظة مع كل طلب.
-- RLS بنفس منطق business_products: قراءة عامة للصفوف المفعّلة + إدارة
-- لمن يدير منطقة المحل. الجدول القديم product_options زي ما هو (مش بنلمسه).
-- ============================================================

create table if not exists public.product_option_groups (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.business_products(id) on delete cascade,
  name text not null,
  kind text not null default 'quick',
  selection text not null default 'single',
  is_required boolean not null default false,
  min_select int not null default 0,
  max_select int,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists pog_product_idx on public.product_option_groups(product_id);

create table if not exists public.product_option_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.product_option_groups(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null default 0,
  image_url text,
  orders_count int not null default 0,
  is_default boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists poi_group_idx on public.product_option_items(group_id);

create table if not exists public.product_pairs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.business_products(id) on delete cascade,
  related_product_id uuid not null references public.business_products(id) on delete cascade,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(product_id, related_product_id)
);

create table if not exists public.order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.ds_orders(id) on delete cascade,
  product_id uuid,
  group_name text,
  item_name text,
  price numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists oio_order_idx on public.order_item_options(order_id);

-- ---------- الصلاحيات (زي business_products) ----------
grant select on public.product_option_groups to anon, authenticated;
grant select on public.product_option_items  to anon, authenticated;
grant select on public.product_pairs         to anon, authenticated;
grant insert, update, delete on public.product_option_groups to authenticated;
grant insert, update, delete on public.product_option_items  to authenticated;
grant insert, update, delete on public.product_pairs         to authenticated;
grant all on public.product_option_groups, public.product_option_items, public.product_pairs to service_role;
-- خيارات الطلب فيها بيانات عملاء: مفيش قراءة عامة
grant select on public.order_item_options to authenticated;
grant all on public.order_item_options to service_role;

alter table public.product_option_groups enable row level security;
alter table public.product_option_items  enable row level security;
alter table public.product_pairs         enable row level security;
alter table public.order_item_options    enable row level security;

-- ---------- القراءة العامة: المفعّل بس ----------
drop policy if exists pog_public_read on public.product_option_groups;
create policy pog_public_read on public.product_option_groups
  for select to anon, authenticated using (is_active = true);

drop policy if exists poi_public_read on public.product_option_items;
create policy poi_public_read on public.product_option_items
  for select to anon, authenticated using (is_active = true);

drop policy if exists pp_public_read on public.product_pairs;
create policy pp_public_read on public.product_pairs
  for select to anon, authenticated using (is_active = true);

-- ---------- الإدارة: نفس شرط products_admin_manage ----------
drop policy if exists pog_admin_manage on public.product_option_groups;
create policy pog_admin_manage on public.product_option_groups
  for all to authenticated
  using (exists (select 1 from public.business_products p
                  join public.businesses b on b.id = p.business_id
                 where p.id = product_option_groups.product_id
                   and public.can_manage_area(b.area_id)))
  with check (exists (select 1 from public.business_products p
                  join public.businesses b on b.id = p.business_id
                 where p.id = product_option_groups.product_id
                   and public.can_manage_area(b.area_id)));

drop policy if exists poi_admin_manage on public.product_option_items;
create policy poi_admin_manage on public.product_option_items
  for all to authenticated
  using (exists (select 1 from public.product_option_groups g
                  join public.business_products p on p.id = g.product_id
                  join public.businesses b on b.id = p.business_id
                 where g.id = product_option_items.group_id
                   and public.can_manage_area(b.area_id)))
  with check (exists (select 1 from public.product_option_groups g
                  join public.business_products p on p.id = g.product_id
                  join public.businesses b on b.id = p.business_id
                 where g.id = product_option_items.group_id
                   and public.can_manage_area(b.area_id)));

drop policy if exists pp_admin_manage on public.product_pairs;
create policy pp_admin_manage on public.product_pairs
  for all to authenticated
  using (exists (select 1 from public.business_products p
                  join public.businesses b on b.id = p.business_id
                 where p.id = product_pairs.product_id
                   and public.can_manage_area(b.area_id)))
  with check (exists (select 1 from public.business_products p
                  join public.businesses b on b.id = p.business_id
                 where p.id = product_pairs.product_id
                   and public.can_manage_area(b.area_id)));

drop policy if exists oio_admin_manage on public.order_item_options;
create policy oio_admin_manage on public.order_item_options
  for all to authenticated
  using (exists (select 1 from public.ds_orders o
                  join public.businesses b on b.id = o.business_id
                 where o.id = order_item_options.order_id
                   and public.can_manage_area(b.area_id)))
  with check (exists (select 1 from public.ds_orders o
                  join public.businesses b on b.id = o.business_id
                 where o.id = order_item_options.order_id
                   and public.can_manage_area(b.area_id)));
