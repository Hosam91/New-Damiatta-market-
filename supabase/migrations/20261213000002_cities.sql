-- City of a product or submission, from a fixed list of Damietta Governorate's cities so the
-- public site can filter by it. The slugs match Dubizzle's location slugs (imports map 1:1).
-- Must stay in sync with src/lib/cities.ts. `area` stays as the free-text district.

create domain public.city as text check (value in (
  'new-damietta', 'damietta-city', 'ras-al-bar', 'kafr-saad', 'fareskour', 'kafr-al-bateekh',
  'zarqa', 'ezbet-al-burj', 'saro', 'mit-abughalb', 'markaz-el-rodah'
));

alter table public.products add column city public.city;
alter table public.submissions add column city public.city;
create index products_city_idx on public.products (city, status, published_at desc);

-- Existing rows: imported areas start with the city's Arabic name ("دمياط الجديدة - الحي الاول").
with names (slug, name) as (values
  ('new-damietta', 'دمياط الجديدة'), ('damietta-city', 'مدينة دمياط'), ('ras-al-bar', 'رأس البر'),
  ('kafr-saad', 'كفر سعد'), ('fareskour', 'فارسكور'), ('kafr-al-bateekh', 'كفر البطيخ'),
  ('zarqa', 'الزرقا'), ('ezbet-al-burj', 'عزبة البرج'), ('saro', 'السرو'),
  ('mit-abughalb', 'ميت أبوغالب'), ('markaz-el-rodah', 'مركز الروضة')
)
update public.products p set city = names.slug::public.city
from names
where p.city is null and p.area like names.name || '%';

-- save_product and submit_listing gain p_city. It defaults to null so callers that do not
-- send it yet keep working; the forms always send it.
drop function public.save_product(uuid, text, text, numeric, boolean, public.product_condition,
  text, uuid, public.product_status, text, text, text);

create function public.save_product(
  p_id uuid, p_title text, p_description text, p_price numeric, p_is_negotiable boolean,
  p_condition public.product_condition, p_area text, p_category_id uuid,
  p_status public.product_status, p_contact_name text, p_contact_phone text, p_contact_whatsapp text,
  p_city public.city default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into public.products (title, description, price, is_negotiable, condition, area, city, category_id, status)
    values (p_title, p_description, p_price, p_is_negotiable, p_condition, p_area, p_city, p_category_id, p_status)
    returning id into v_id;
  else
    update public.products set title = p_title, description = p_description, price = p_price,
      is_negotiable = p_is_negotiable, condition = p_condition, area = p_area,
      city = coalesce(p_city, city), category_id = p_category_id, status = p_status
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'product_not_found'; end if;
  end if;

  insert into public.product_contacts (product_id, contact_name, contact_phone, contact_whatsapp)
  values (v_id, p_contact_name, p_contact_phone, p_contact_whatsapp)
  on conflict (product_id) do update set contact_name = excluded.contact_name,
    contact_phone = excluded.contact_phone, contact_whatsapp = excluded.contact_whatsapp;
  return v_id;
end $$;

revoke all on function public.save_product(uuid, text, text, numeric, boolean, public.product_condition,
  text, uuid, public.product_status, text, text, text, public.city) from public, anon;
grant execute on function public.save_product(uuid, text, text, numeric, boolean, public.product_condition,
  text, uuid, public.product_status, text, text, text, public.city) to authenticated;

drop function public.submit_listing(text, text, numeric, boolean, public.product_condition,
  text, uuid, text, text, text);

create function public.submit_listing(
  p_title text, p_description text, p_price numeric, p_is_negotiable boolean,
  p_condition public.product_condition, p_area text, p_category_id uuid,
  p_contact_name text, p_contact_phone text, p_contact_whatsapp text,
  p_city public.city default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  insert into public.submissions (
    title, description, price, is_negotiable, condition, area, city, category_id,
    contact_name, contact_phone, contact_whatsapp
  ) values (
    p_title, p_description, p_price, p_is_negotiable, p_condition, p_area, p_city, p_category_id,
    p_contact_name, p_contact_phone, p_contact_whatsapp
  ) returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'phone_pending_exists';
end $$;

revoke all on function public.submit_listing(text, text, numeric, boolean, public.product_condition,
  text, uuid, text, text, text, public.city) from public;
grant execute on function public.submit_listing(text, text, numeric, boolean, public.product_condition,
  text, uuid, text, text, text, public.city) to anon, authenticated;

-- import_listings: same as before, plus the optional "city" of each item.
create or replace function public.import_listings(p_source text, p_items jsonb)
returns table (created integer, updated integer, failed integer)
language plpgsql security invoker set search_path = '' as $$
declare
  v_item jsonb;
  v_id uuid;
  v_images jsonb;
  v_old_images jsonb;
  v_created integer := 0;
  v_updated integer := 0;
  v_failed integer := 0;
  v_result text;
begin
  for v_item in select * from jsonb_array_elements(p_items) loop
  begin
    v_images := coalesce(v_item -> 'images', '[]'::jsonb);
    v_result := null;

    select id into v_id from public.products
    where source = p_source and source_id = v_item ->> 'source_id';

    if v_id is null then
      insert into public.products (
        title, description, price, is_negotiable, condition, area, city, category_id, status,
        published_at, source, source_id, source_url, last_seen_at
      ) values (
        v_item ->> 'title', v_item ->> 'description', (v_item ->> 'price')::numeric,
        (v_item ->> 'is_negotiable')::boolean, (v_item ->> 'condition')::public.product_condition,
        v_item ->> 'area', (v_item ->> 'city')::public.city, (v_item ->> 'category_id')::uuid,
        'published', (v_item ->> 'published_at')::timestamptz, p_source, v_item ->> 'source_id',
        v_item ->> 'source_url', now()
      ) returning id into v_id;
      v_result := 'created';
      v_old_images := '[]'::jsonb;
    else
      update public.products set
        title = v_item ->> 'title',
        description = v_item ->> 'description',
        price = (v_item ->> 'price')::numeric,
        is_negotiable = (v_item ->> 'is_negotiable')::boolean,
        condition = (v_item ->> 'condition')::public.product_condition,
        area = v_item ->> 'area',
        city = (v_item ->> 'city')::public.city,
        category_id = (v_item ->> 'category_id')::uuid,
        source_url = v_item ->> 'source_url'
      where id = v_id
        and (title, description, price, is_negotiable, condition, area, city::text, category_id, source_url)
        is distinct from (
          v_item ->> 'title', v_item ->> 'description', (v_item ->> 'price')::numeric,
          (v_item ->> 'is_negotiable')::boolean, (v_item ->> 'condition')::public.product_condition,
          v_item ->> 'area', v_item ->> 'city', (v_item ->> 'category_id')::uuid,
          v_item ->> 'source_url');
      if found then v_result := 'updated'; end if;
      update public.products set last_seen_at = now() where id = v_id;

      select coalesce(jsonb_agg(jsonb_build_object('full', storage_path, 'thumb', thumbnail_path)
        order by display_order, created_at), '[]'::jsonb)
      into v_old_images from public.product_images where product_id = v_id;
    end if;

    if v_old_images is distinct from v_images then
      delete from public.product_images where product_id = v_id;
      insert into public.product_images (product_id, storage_path, thumbnail_path, display_order)
      select v_id, image ->> 'full', image ->> 'thumb', (position - 1)::integer
      from jsonb_array_elements(v_images) with ordinality as list(image, position)
      where position <= 6;
      v_result := coalesce(v_result, 'updated');
    end if;

    -- Counted only here: variables are not rolled back when the block fails.
    if v_result = 'created' then v_created := v_created + 1;
    elsif v_result = 'updated' then v_updated := v_updated + 1;
    end if;
  exception when others then
    -- One listing that breaks a rule (e.g. an image URL already used by another listing)
    -- is skipped, without losing the rest of the batch.
    raise warning 'import_listings: skipped % (%)', v_item ->> 'source_id', sqlerrm;
    v_failed := v_failed + 1;
  end;
  end loop;

  return query select v_created, v_updated, v_failed;
end $$;
