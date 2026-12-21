-- ============================================================
-- روابط المحلات القصيرة: dalilsamasta.github.io/s/<code>
-- businesses.short_code (6 حروف a-z0-9) + توليد تلقائي + دوال اللوحات
-- ============================================================

alter table public.businesses add column if not exists short_code text;
create unique index if not exists businesses_short_code_key on public.businesses(short_code);

-- مولد الكود (من غير حروف/أرقام بتتلخبط: o l 0 1)
create or replace function public.gen_short_code(p_len int default 6)
returns text language sql volatile
as $fn$
  select string_agg(substr('abcdefghijkmnpqrstuvwxyz23456789', (floor(random()*32))::int + 1, 1), '')
  from generate_series(1, greatest(4, least(12, coalesce(p_len, 6))));
$fn$;

-- تعبئة كل المحلات الموجودة
do $do$
declare r record; c text; tries int;
begin
  for r in select b.id from public.businesses b
            where b.short_code is null or btrim(b.short_code) = '' loop
    tries := 0;
    loop
      c := public.gen_short_code(6);
      exit when not exists (select 1 from public.businesses b where b.short_code = c);
      tries := tries + 1;
      if tries > 60 then raise exception 'مش قادر أولّد كود فريد'; end if;
    end loop;
    update public.businesses set short_code = c where id = r.id;
  end loop;
end $do$;

-- أي محل جديد ياخد كود لوحده
create or replace function public.businesses_short_code_set()
returns trigger language plpgsql
as $fn$
declare c text; tries int := 0;
begin
  if new.short_code is null or btrim(new.short_code) = '' then
    loop
      c := public.gen_short_code(6);
      exit when not exists (select 1 from public.businesses b where b.short_code = c);
      tries := tries + 1;
      exit when tries > 60;
    end loop;
    new.short_code := c;
  else
    new.short_code := lower(btrim(new.short_code));
  end if;
  return new;
end $fn$;

drop trigger if exists trg_businesses_short_code on public.businesses;
create trigger trg_businesses_short_code before insert on public.businesses
for each row execute function public.businesses_short_code_set();

-- لوحة المحل: كود المحل
create or replace function public.api_shop_short_code(p_token text)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff; c text;
begin
  v := public.api_shop_ctx(p_token);
  select b.short_code into c from public.businesses b where b.id = v.business_id;
  return json_build_object('short_code', c);
end $fn$;

-- لوحة الأدمن: أكواد كل المحلات
create or replace function public.api_admin_short_codes(p_token text)
returns json language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.staff;
begin
  v := public.staff_auth(p_token);
  if v.role <> 'admin' then raise exception 'مش مسموح' using errcode = '42501'; end if;
  return coalesce((
    select json_agg(json_build_object('id', b.id, 'short_code', b.short_code))
    from public.businesses b), '[]'::json);
end $fn$;

grant execute on function public.api_shop_short_code(text) to authenticated;
grant execute on function public.api_admin_short_codes(text) to authenticated;
