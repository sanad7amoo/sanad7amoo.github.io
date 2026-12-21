-- ============================================================
-- سند — حقول المنتج حسب نشاط المحل (ملابس / مطاعم / سوبر ماركت / ...)
-- ============================================================

alter table public.business_products add column if not exists units text[] not null default '{}';
alter table public.categories add column if not exists activity_kind text not null default 'retail';

update public.categories set activity_kind = 'food'
 where id in (1,2,3,4,28,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48);
update public.categories set activity_kind = 'clothing' where id in (9,10);
update public.categories set activity_kind = 'market'   where id in (6,7,8,30);
update public.categories set activity_kind = 'pharmacy' where id in (5);
update public.categories set activity_kind = 'service'  where id in (14,15,16,17,18,19,20,21,22,23,24);
update public.categories set activity_kind = 'retail'   where id in (11,12,13,29,31,32,33);

-- وقت التحضير مطلوب بس في الأكل والسوبر ماركت والصيدلية
update public.categories set needs_prep = (activity_kind in ('food','market','pharmacy'));
update public.businesses b set prep_minutes = 0
  from public.categories c
 where c.id = b.category_id and c.needs_prep = false;

-- إعدادات المحل: نوع النشاط + التحضير
create or replace function public.api_shop_prep_info(p_token text)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; np boolean; pm int; cn text; ak text;
begin
  v := public.api_shop_ctx(p_token);
  select coalesce(c.needs_prep, true), coalesce(b.prep_minutes, 0), c.name, coalesce(c.activity_kind, 'retail')
    into np, pm, cn, ak
    from public.businesses b
    left join public.categories c on c.id = b.category_id
   where b.id = v.business_id;
  return json_build_object('needs_prep', coalesce(np, true),
                           'prep_minutes', coalesce(pm, 0),
                           'category_name', cn,
                           'activity_kind', coalesce(ak, 'retail'));
end $fn$;

-- حفظ مقاسات / ماركات / وحدات المنتج
create or replace function public.api_shop_product_chips_save(
  p_token text, p_id uuid default null, p_sizes text[] default '{}',
  p_brands text[] default '{}', p_units text[] default '{}')
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; sz text[]; br text[]; un text[]; nid uuid;
begin
  v := public.api_shop_ctx(p_token);

  select coalesce(array_agg(left(btrim(x), 24) order by ord), '{}'::text[]) into sz
    from unnest(coalesce(p_sizes, '{}'::text[])) with ordinality as u(x, ord) where btrim(x) <> '';
  select coalesce(array_agg(left(btrim(x), 24) order by ord), '{}'::text[]) into br
    from unnest(coalesce(p_brands, '{}'::text[])) with ordinality as u(x, ord) where btrim(x) <> '';
  select coalesce(array_agg(left(btrim(x), 24) order by ord), '{}'::text[]) into un
    from unnest(coalesce(p_units, '{}'::text[])) with ordinality as u(x, ord) where btrim(x) <> '';

  sz := (select coalesce(array_agg(t), '{}'::text[]) from (select distinct t from unnest(sz) t) q);
  br := (select coalesce(array_agg(t), '{}'::text[]) from (select distinct t from unnest(br) t) q);
  un := (select coalesce(array_agg(t), '{}'::text[]) from (select distinct t from unnest(un) t) q);

  update public.business_products p
     set sizes = sz, brands = br, units = un
   where p.id = p_id and p.business_id = v.business_id
  returning p.id into nid;
  if nid is null then raise exception 'المنتج مش موجود' using errcode = '22023'; end if;

  return json_build_object('ok', true, 'id', nid, 'sizes', sz, 'brands', br, 'units', un);
end $fn$;

-- قائمة المنتجات بترجّع الحقول الجديدة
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
           'brands', coalesce(z.brands, '{}'::text[]), 'units', coalesce(z.units, '{}'::text[]))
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
grant execute on function public.api_shop_product_chips_save(text, uuid, text[], text[], text[]) to authenticated;
