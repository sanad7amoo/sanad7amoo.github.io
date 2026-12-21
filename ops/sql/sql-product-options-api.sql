-- ============================================================
-- سند — دوال «قابل للتخصيص»
--  * api_shop_*  : لوحة المحل (بالتوكن زي باقي اللوحة)
--  * api_product_extras : للتطبيق (قراءة عامة للشيت)
-- ============================================================

-- ---------- 1) المحرر: قراءة مجموعات وإضافات و«تُطلب معًا» لمنتج ----------
create or replace function public.api_shop_product_options(p_token text, p_product_id uuid default null)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff;
begin
  v := public.api_shop_ctx(p_token);
  if not exists (select 1 from public.business_products p where p.id = p_product_id and p.business_id = v.business_id) then
    raise exception 'المنتج مش موجود' using errcode = '22023';
  end if;
  return json_build_object(
    'product', (select json_build_object('id', p.id, 'name', p.name, 'price', p.price, 'customizable', p.customizable)
                  from public.business_products p where p.id = p_product_id),
    'groups', coalesce((
      select json_agg(json_build_object(
        'id', g.id, 'name', g.name, 'kind', g.kind, 'selection', g.selection,
        'is_required', g.is_required, 'min_select', g.min_select, 'max_select', g.max_select,
        'sort_order', g.sort_order, 'is_active', g.is_active,
        'items', coalesce((
          select json_agg(json_build_object(
            'id', i.id, 'name', i.name, 'price', i.price, 'image_url', i.image_url,
            'orders_count', i.orders_count, 'is_default', i.is_default,
            'sort_order', i.sort_order, 'is_active', i.is_active)
            order by i.sort_order, i.created_at)
          from public.product_option_items i where i.group_id = g.id), '[]'::json)
      ) order by g.sort_order, g.created_at)
      from public.product_option_groups g where g.product_id = p_product_id), '[]'::json),
    'pairs', coalesce((
      select json_agg(json_build_object(
        'id', pp.related_product_id, 'name', r.name, 'price', r.price,
        'image_url', r.image_url, 'is_active', r.is_active, 'sort_order', pp.sort_order)
        order by pp.sort_order)
      from public.product_pairs pp join public.business_products r on r.id = pp.related_product_id
      where pp.product_id = p_product_id), '[]'::json)
  );
end $fn$;

-- ---------- 2) حفظ / تعديل مجموعة ----------
create or replace function public.api_shop_option_group_save(
  p_token text, p_id uuid default null, p_product_id uuid default null, p_name text default null,
  p_kind text default 'quick', p_selection text default 'single', p_is_required boolean default false,
  p_min_select int default 0, p_max_select int default null, p_sort_order int default 0,
  p_is_active boolean default true)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; nid uuid; k text; s text; mn int; mx int;
begin
  v := public.api_shop_ctx(p_token);
  if coalesce(btrim(coalesce(p_name, '')), '') = '' then
    raise exception 'اكتب اسم المجموعة' using errcode = '22023';
  end if;
  k  := case when p_kind = 'extra' then 'extra' else 'quick' end;
  s  := case when p_selection = 'multi' then 'multi' else 'single' end;
  mn := greatest(0, coalesce(p_min_select, 0));
  mx := case when s = 'single' then 1 else nullif(greatest(coalesce(p_max_select, 0), 0), 0) end;

  if p_id is null then
    if not exists (select 1 from public.business_products p where p.id = p_product_id and p.business_id = v.business_id) then
      raise exception 'المنتج مش موجود' using errcode = '22023';
    end if;
    insert into public.product_option_groups(product_id, name, kind, selection, is_required, min_select, max_select, sort_order, is_active)
    values (p_product_id, btrim(p_name), k, s, coalesce(p_is_required, false), mn, mx, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning id into nid;
  else
    update public.product_option_groups g
       set name = btrim(p_name), kind = k, selection = s, is_required = coalesce(p_is_required, false),
           min_select = mn, max_select = mx, sort_order = coalesce(p_sort_order, 0), is_active = coalesce(p_is_active, true)
     where g.id = p_id
       and exists (select 1 from public.business_products p where p.id = g.product_id and p.business_id = v.business_id)
    returning g.id into nid;
    if nid is null then raise exception 'المجموعة مش موجودة' using errcode = '22023'; end if;
  end if;
  return json_build_object('ok', true, 'id', nid);
end $fn$;

-- ---------- 3) مسح مجموعة ----------
create or replace function public.api_shop_option_group_delete(p_token text, p_id uuid default null)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; n int;
begin
  v := public.api_shop_ctx(p_token);
  delete from public.product_option_groups g
   where g.id = p_id
     and exists (select 1 from public.business_products p where p.id = g.product_id and p.business_id = v.business_id);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'المجموعة مش موجودة' using errcode = '22023'; end if;
  return json_build_object('ok', true);
end $fn$;

-- ---------- 4) حفظ / تعديل عنصر (اختيار أو إضافة) ----------
create or replace function public.api_shop_option_item_save(
  p_token text, p_id uuid default null, p_group_id uuid default null, p_name text default null,
  p_price numeric default 0, p_image_url text default null, p_orders_count int default 0,
  p_is_default boolean default false, p_sort_order int default 0, p_is_active boolean default true)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; nid uuid; img text;
begin
  v := public.api_shop_ctx(p_token);
  if coalesce(btrim(coalesce(p_name, '')), '') = '' then
    raise exception 'اكتب اسم العنصر' using errcode = '22023';
  end if;
  if coalesce(p_price, 0) < 0 then
    raise exception 'السعر مش ممكن يكون سالب' using errcode = '22023';
  end if;
  img := nullif(btrim(coalesce(p_image_url, '')), '');

  if p_id is null then
    if not exists (
      select 1 from public.product_option_groups g
        join public.business_products p on p.id = g.product_id
       where g.id = p_group_id and p.business_id = v.business_id) then
      raise exception 'المجموعة مش موجودة' using errcode = '22023';
    end if;
    insert into public.product_option_items(group_id, name, price, image_url, orders_count, is_default, sort_order, is_active)
    values (p_group_id, btrim(p_name), coalesce(p_price, 0), img, greatest(coalesce(p_orders_count, 0), 0),
            coalesce(p_is_default, false), coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning id into nid;
  else
    update public.product_option_items i
       set name = btrim(p_name), price = coalesce(p_price, 0), image_url = img,
           orders_count = greatest(coalesce(p_orders_count, 0), 0), is_default = coalesce(p_is_default, false),
           sort_order = coalesce(p_sort_order, 0), is_active = coalesce(p_is_active, true)
     where i.id = p_id
       and exists (select 1 from public.product_option_groups g
                     join public.business_products p on p.id = g.product_id
                    where g.id = i.group_id and p.business_id = v.business_id)
    returning i.id into nid;
    if nid is null then raise exception 'العنصر مش موجود' using errcode = '22023'; end if;
  end if;

  -- لو العنصر «محدد من الأول» في مجموعة اختيار واحد، يفضل هو الوحيد المحدد
  if coalesce(p_is_default, false) then
    update public.product_option_items i
       set is_default = false
     where i.group_id = (select i2.group_id from public.product_option_items i2 where i2.id = nid)
       and i.id <> nid
       and exists (select 1 from public.product_option_groups g where g.id = i.group_id and g.selection = 'single');
  end if;

  return json_build_object('ok', true, 'id', nid);
end $fn$;

-- ---------- 5) مسح عنصر ----------
create or replace function public.api_shop_option_item_delete(p_token text, p_id uuid default null)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; n int;
begin
  v := public.api_shop_ctx(p_token);
  delete from public.product_option_items i
   where i.id = p_id
     and exists (select 1 from public.product_option_groups g
                   join public.business_products p on p.id = g.product_id
                  where g.id = i.group_id and p.business_id = v.business_id);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'العنصر مش موجود' using errcode = '22023'; end if;
  return json_build_object('ok', true);
end $fn$;

-- ---------- 6) «تُطلب معًا»: حفظ القائمة بالترتيب ----------
create or replace function public.api_shop_pairs_save(p_token text, p_product_id uuid default null, p_ids uuid[] default '{}')
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; pid uuid; i int := 0; bad int;
begin
  v := public.api_shop_ctx(p_token);
  if not exists (select 1 from public.business_products p where p.id = p_product_id and p.business_id = v.business_id) then
    raise exception 'المنتج مش موجود' using errcode = '22023';
  end if;

  select count(*) into bad
    from unnest(coalesce(p_ids, '{}'::uuid[])) x(id)
   where x.id <> p_product_id
     and not exists (select 1 from public.business_products p where p.id = x.id and p.business_id = v.business_id);
  if bad > 0 then
    raise exception 'فيه منتج مش تابع للمحل' using errcode = '22023';
  end if;

  delete from public.product_pairs where product_id = p_product_id;
  foreach pid in array coalesce(p_ids, '{}'::uuid[]) loop
    if pid is distinct from p_product_id then
      insert into public.product_pairs(product_id, related_product_id, sort_order, is_active)
      values (p_product_id, pid, i, true)
      on conflict (product_id, related_product_id) do nothing;
      i := i + 1;
    end if;
  end loop;
  return json_build_object('ok', true, 'count', i);
end $fn$;

-- ---------- 7) تشغيل/إيقاف «قابل للتخصيص» للمنتج ----------
create or replace function public.api_shop_product_customizable(p_token text, p_id uuid default null, p_on boolean default true)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; nid uuid;
begin
  v := public.api_shop_ctx(p_token);
  update public.business_products p
     set customizable = coalesce(p_on, true)
   where p.id = p_id and p.business_id = v.business_id
  returning p.id into nid;
  if nid is null then raise exception 'المنتج مش موجود' using errcode = '22023'; end if;
  return json_build_object('ok', true, 'customizable', coalesce(p_on, true));
end $fn$;

-- ---------- 8) للتطبيق: شيت «قابل للتخصيص» في قراءة واحدة ----------
create or replace function public.api_product_extras(p_product_id uuid)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare pid uuid; bizz uuid;
begin
  select p.id, p.business_id into pid, bizz from public.business_products p
   where p.id = p_product_id and p.is_active = true;
  if pid is null then return json_build_object('groups', '[]'::json, 'pairs', '[]'::json); end if;

  return json_build_object(
    'groups', coalesce((
      select json_agg(json_build_object(
        'id', g.id, 'name', g.name, 'kind', g.kind, 'selection', g.selection,
        'is_required', g.is_required, 'min_select', g.min_select,
        'max_select', coalesce(g.max_select, case when g.selection = 'multi' then null else 1 end),
        'sort_order', g.sort_order,
        'items', coalesce((
          select json_agg(json_build_object(
            'id', i.id, 'name', i.name, 'price', i.price, 'image_url', i.image_url,
            'is_default', i.is_default, 'orders_count', i.orders_count, 'sort_order', i.sort_order)
            order by i.sort_order, i.orders_count desc, i.created_at)
          from public.product_option_items i
          where i.group_id = g.id and i.is_active = true), '[]'::json)
      ) order by g.sort_order, g.created_at)
      from public.product_option_groups g
      where g.product_id = pid and g.is_active = true), '[]'::json),
    'pairs', coalesce((
      select json_agg(json_build_object(
        'id', r.id, 'name', r.name, 'price', r.price, 'image_url', r.image_url,
        'compare_price', r.compare_price, 'sort_order', pp.sort_order)
        order by pp.sort_order)
      from public.product_pairs pp
        join public.business_products r on r.id = pp.related_product_id
      where pp.product_id = pid and pp.is_active = true and r.is_active = true
        and r.business_id = bizz), '[]'::json)
  );
end $fn$;

grant execute on function public.api_product_extras(uuid) to anon, authenticated;
grant execute on function public.api_shop_product_options(text, uuid) to authenticated;
grant execute on function public.api_shop_option_group_save(text, uuid, uuid, text, text, text, boolean, int, int, int, boolean) to authenticated;
grant execute on function public.api_shop_option_group_delete(text, uuid) to authenticated;
grant execute on function public.api_shop_option_item_save(text, uuid, uuid, text, numeric, text, int, boolean, int, boolean) to authenticated;
grant execute on function public.api_shop_option_item_delete(text, uuid) to authenticated;
grant execute on function public.api_shop_pairs_save(text, uuid, uuid[]) to authenticated;
grant execute on function public.api_shop_product_customizable(text, uuid, boolean) to authenticated;
