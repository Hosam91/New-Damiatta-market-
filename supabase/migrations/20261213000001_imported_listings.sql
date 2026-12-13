-- Listings imported from other sites (currently only Dubizzle, Damietta Governorate).
-- An imported product has no product_contacts row: buyers contact the seller on the
-- original site through source_url. Its images are full https:// URLs on the source
-- site, stored in storage_path/thumbnail_path instead of paths in our bucket.

alter table public.products
  add column source text check (source in ('dubizzle')),
  add column source_id text check (char_length(source_id) <= 40),
  add column source_url text check (source_url ~ '^https://'),
  add column last_seen_at timestamptz,
  add constraint products_source_complete
    check ((source is null) = (source_id is null) and (source is null) = (source_url is null));

create unique index products_source_idx on public.products (source, source_id)
  where source is not null;

insert into public.categories (name, slug) values ('مركبات', 'vehicles')
on conflict do nothing;

-- Creates or updates a batch of imported listings. Runs as the caller, so only an admin
-- can use it (RLS). New listings are published; for existing ones the status is never
-- touched, so a listing an admin hid stays hidden. A listing that breaks a rule is skipped
-- and counted as failed.
-- p_items: [{ source_id, source_url, title, description, price, is_negotiable, condition,
--             area, category_id, published_at, images: [{ full, thumb }] }]
create function public.import_listings(p_source text, p_items jsonb)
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
        title, description, price, is_negotiable, condition, area, category_id, status,
        published_at, source, source_id, source_url, last_seen_at
      ) values (
        v_item ->> 'title', v_item ->> 'description', (v_item ->> 'price')::numeric,
        (v_item ->> 'is_negotiable')::boolean, (v_item ->> 'condition')::public.product_condition,
        v_item ->> 'area', (v_item ->> 'category_id')::uuid, 'published',
        (v_item ->> 'published_at')::timestamptz, p_source, v_item ->> 'source_id',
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
        category_id = (v_item ->> 'category_id')::uuid,
        source_url = v_item ->> 'source_url'
      where id = v_id and (title, description, price, is_negotiable, condition, area, category_id, source_url)
        is distinct from (
          v_item ->> 'title', v_item ->> 'description', (v_item ->> 'price')::numeric,
          (v_item ->> 'is_negotiable')::boolean, (v_item ->> 'condition')::public.product_condition,
          v_item ->> 'area', (v_item ->> 'category_id')::uuid, v_item ->> 'source_url');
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

-- Hides published imports that the latest complete run did not see (sold or removed
-- on the source site). Returns how many were hidden.
create function public.hide_missing_imports(p_source text, p_seen_before timestamptz)
returns integer
language sql security invoker set search_path = '' as $$
  with hidden as (
    update public.products set status = 'draft'
    where source = p_source and status = 'published' and last_seen_at < p_seen_before
    returning 1
  )
  select count(*)::integer from hidden;
$$;

revoke all on function public.import_listings(text, jsonb) from public, anon;
grant execute on function public.import_listings(text, jsonb) to authenticated;
revoke all on function public.hide_missing_imports(text, timestamptz) from public, anon;
grant execute on function public.hide_missing_imports(text, timestamptz) to authenticated;
