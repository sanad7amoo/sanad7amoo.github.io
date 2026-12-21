-- ============================================================
-- سند — المقاسات والماركات (chips) + وقت التحضير حسب نوع المحل
-- ============================================================

-- 1) المقاسات والماركات على المنتج
alter table public.business_products add column if not exists sizes  text[] not null default '{}';
alter table public.business_products add column if not exists brands text[] not null default '{}';

-- 2) هل القسم محتاج وقت تحضير؟ (المطاعم والكافيهات آه، الملابس والخدمات لأ)
alter table public.categories add column if not exists needs_prep boolean not null default true;

update public.categories set needs_prep = false
 where id in (9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,29,31,32,33);
update public.categories set needs_prep = true
 where id in (1,2,3,4,5,6,7,8,28,30,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48);

-- المحلات اللي مش محتاجة تحضير: وقت التحضير = 0
update public.businesses b
   set prep_minutes = 0
  from public.categories c
 where c.id = b.category_id and c.needs_prep = false;

-- 3) إعدادات التحضير للمحل (للوحة)
create or replace function public.api_shop_prep_info(p_token text)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; np boolean; pm int; cn text;
begin
  v := public.api_shop_ctx(p_token);
  select coalesce(c.needs_prep, true), coalesce(b.prep_minutes, 0), c.name
    into np, pm, cn
    from public.businesses b
    left join public.categories c on c.id = b.category_id
   where b.id = v.business_id;
  return json_build_object('needs_prep', coalesce(np, true),
                           'prep_minutes', coalesce(pm, 0),
                           'category_name', cn);
end $fn$;

-- 4) حفظ مقاسات وماركات المنتج
create or replace function public.api_shop_product_chips_save(
  p_token text, p_id uuid default null, p_sizes text[] default '{}', p_brands text[] default '{}')
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; sz text[]; br text[]; nid uuid;
begin
  v := public.api_shop_ctx(p_token);

  select coalesce(array_agg(left(btrim(x), 24) order by ord), '{}'::text[])
    into sz
    from unnest(coalesce(p_sizes, '{}'::text[])) with ordinality as u(x, ord)
   where btrim(x) <> '';
  select coalesce(array_agg(left(btrim(x), 24) order by ord), '{}'::text[])
    into br
    from unnest(coalesce(p_brands, '{}'::text[])) with ordinality as u(x, ord)
   where btrim(x) <> '';

  sz := (select coalesce(array_agg(t), '{}'::text[]) from (select distinct t from unnest(sz) t) q);
  br := (select coalesce(array_agg(t), '{}'::text[]) from (select distinct t from unnest(br) t) q);

  update public.business_products p
     set sizes = sz, brands = br
   where p.id = p_id and p.business_id = v.business_id
  returning p.id into nid;
  if nid is null then raise exception 'المنتج مش موجود' using errcode = '22023'; end if;

  return json_build_object('ok', true, 'id', nid, 'sizes', sz, 'brands', br);
end $fn$;

-- 5) قائمة منتجات المحل بترجّع المقاسات والماركات كمان
create or replace function public.api_shop_products_v2(
  p_token text, p_q text default null, p_cat uuid default null,
  p_active text default 'all', p_limit int default 50, p_offset int default 0)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; q text; r json; tot int; lim int; off int;
begin
  v := public.api_shop_ctx(p_token);
  q := nullif(btrim(coalesce(p_q, '')), '');
  lim := greatest(1, least(200, coalesce(p_limit, 50))); off := greatest(0, coalesce(p_offset, 0));
  select count(*) into tot from public.business_products p
   where p.business_id = v.business_id and p.archived_at is null
     and (q is null or p.name ilike '%'||q||'%')
     and (p_cat is null or p.category_id = p_cat)
     and (p_active is null or p_active = 'all'
          or (p_active = 'on' and coalesce(p.is_active, true))
          or (p_active = 'off' and not coalesce(p.is_active, true)));
  select coalesce(json_agg(json_build_object(
           'id', z.id, 'name', z.name, 'price', z.price, 'compare_price', z.compare_price,
           'description', z.description, 'image_url', z.image_url, 'is_active', z.is_active,
           'sold_out', coalesce(z.sold_out, false), 'category_id', z.category_id,
           'category_name', z.category_name, 'sort_order', z.sort_order,
           'orders_count', z.orders_count, 'sizes', coalesce(z.sizes, '{}'::text[]),
           'brands', coalesce(z.brands, '{}'::text[]))
         order by z.sort_order, z.name), '[]'::json) into r
    from (select p.*, c.name category_name
            from public.business_products p
            left join public.product_categories c on c.id = p.category_id
           where p.business_id = v.business_id and p.archived_at is null
             and (q is null or p.name ilike '%'||q||'%')
             and (p_cat is null or p.category_id = p_cat)
             and (p_active is null or p_active = 'all'
                  or (p_active = 'on' and coalesce(p.is_active, true))
                  or (p_active = 'off' and not coalesce(p.is_active, true)))
           order by p.sort_order, p.name limit lim offset off) z;
  return json_build_object('rows', coalesce(r, '[]'::json), 'total', tot);
end $fn$;

grant execute on function public.api_shop_prep_info(text) to authenticated;
grant execute on function public.api_shop_product_chips_save(text, uuid, text[], text[]) to authenticated;
