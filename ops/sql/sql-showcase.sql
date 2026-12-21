-- ============================================================
-- سند — معرض أعمال للمحلات الخدمية (كوافير / أتيليه / صنايعية / ...)
-- ============================================================

create table if not exists public.shop_showcase (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  image_url text,
  price numeric(10,2),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists shop_showcase_biz_idx on public.shop_showcase(business_id);

grant select on public.shop_showcase to anon, authenticated;
grant insert, update, delete on public.shop_showcase to authenticated;
grant all on public.shop_showcase to service_role;

alter table public.shop_showcase enable row level security;

drop policy if exists showcase_public_read on public.shop_showcase;
create policy showcase_public_read on public.shop_showcase
  for select to anon, authenticated using (is_active = true);

drop policy if exists showcase_admin_manage on public.shop_showcase;
create policy showcase_admin_manage on public.shop_showcase
  for all to authenticated
  using (exists (select 1 from public.businesses b
                  where b.id = shop_showcase.business_id and public.can_manage_area(b.area_id)))
  with check (exists (select 1 from public.businesses b
                  where b.id = shop_showcase.business_id and public.can_manage_area(b.area_id)));

-- مكتبات بتبيع كتب، فترجع بيع مش خدمة
update public.categories set activity_kind = 'retail' where id = 24;

-- ---------- دوال لوحة المحل ----------
create or replace function public.api_shop_showcase(p_token text)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff;
begin
  v := public.api_shop_ctx(p_token);
  return coalesce((
    select json_agg(json_build_object(
             'id', s.id, 'title', s.title, 'image_url', s.image_url,
             'price', s.price, 'sort_order', s.sort_order, 'is_active', s.is_active)
           order by s.sort_order, s.created_at)
      from public.shop_showcase s
     where s.business_id = v.business_id), '[]'::json);
end $fn$;

create or replace function public.api_shop_showcase_save(
  p_token text, p_id uuid default null, p_title text default null, p_image_url text default null,
  p_price numeric default null, p_sort_order int default 0, p_is_active boolean default true)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; nid uuid; img text;
begin
  v := public.api_shop_ctx(p_token);
  if coalesce(btrim(coalesce(p_title, '')), '') = '' then
    raise exception 'اكتب اسم العمل' using errcode = '22023';
  end if;
  img := nullif(btrim(coalesce(p_image_url, '')), '');
  if p_id is null then
    insert into public.shop_showcase(business_id, title, image_url, price, sort_order, is_active)
    values (v.business_id, btrim(p_title), img, p_price, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning id into nid;
  else
    update public.shop_showcase s
       set title = btrim(p_title), image_url = img, price = p_price,
           sort_order = coalesce(p_sort_order, 0), is_active = coalesce(p_is_active, true)
     where s.id = p_id and s.business_id = v.business_id
    returning s.id into nid;
    if nid is null then raise exception 'العمل مش موجود' using errcode = '22023'; end if;
  end if;
  return json_build_object('ok', true, 'id', nid);
end $fn$;

create or replace function public.api_shop_showcase_delete(p_token text, p_id uuid default null)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; n int;
begin
  v := public.api_shop_ctx(p_token);
  delete from public.shop_showcase s where s.id = p_id and s.business_id = v.business_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'العمل مش موجود' using errcode = '22023'; end if;
  return json_build_object('ok', true);
end $fn$;

-- ---------- للتطبيق / الموقع ----------
create or replace function public.api_shop_showcase_public(p_business_id uuid)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
begin
  return coalesce((
    select json_agg(json_build_object(
             'id', s.id, 'title', s.title, 'image_url', s.image_url,
             'price', s.price, 'sort_order', s.sort_order)
           order by s.sort_order, s.created_at)
      from public.shop_showcase s
     where s.business_id = p_business_id and s.is_active = true), '[]'::json);
end $fn$;

grant execute on function public.api_shop_showcase(text) to authenticated;
grant execute on function public.api_shop_showcase_save(text, uuid, text, text, numeric, int, boolean) to authenticated;
grant execute on function public.api_shop_showcase_delete(text, uuid) to authenticated;
grant execute on function public.api_shop_showcase_public(uuid) to anon, authenticated;
