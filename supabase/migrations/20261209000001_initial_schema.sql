create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;

create type public.product_status as enum ('draft', 'published', 'sold');
create type public.product_condition as enum ('like_new', 'good', 'fair');

-- Must stay in sync with src/lib/arabic.ts
create function public.normalize_arabic(value text) returns text
language sql immutable strict set search_path = '' as $$
  select btrim(regexp_replace(
    translate(
      regexp_replace(lower(value), U&'[\064B-\065F\0670\0640]', '', 'g'),
      U&'\0623\0625\0622\0671\0649\0629\0660\0661\0662\0663\0664\0665\0666\0667\0668\0669',
      U&'\0627\0627\0627\0627\064A\0647' || '0123456789'
    ), '\s+', ' ', 'g'));
$$;

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function private.is_admin() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  description text check (char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  title_normalized text generated always as (public.normalize_arabic(title)) stored,
  description text not null check (char_length(btrim(description)) between 3 and 4000),
  price numeric(10, 2) check (price >= 0),
  is_negotiable boolean not null default false,
  condition public.product_condition not null,
  area text not null check (char_length(btrim(area)) between 2 and 80),
  category_id uuid not null references public.categories (id) on delete restrict,
  status public.product_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

-- Separate table so seller numbers are readable only while a product is published
create table public.product_contacts (
  product_id uuid primary key references public.products (id) on delete cascade,
  contact_name text check (char_length(contact_name) <= 80),
  contact_phone text not null check (contact_phone ~ '^\+20(1[0125][0-9]{8}|[2-9][0-9]{7,8})$'),
  contact_whatsapp text check (contact_whatsapp ~ '^\+201[0125][0-9]{8}$')
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null unique,
  thumbnail_path text not null unique,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now()
);

create table public.site_settings (
  id smallint primary key default 1 check (id = 1),
  admin_whatsapp text check (admin_whatsapp ~ '^\+201[0125][0-9]{8}$'),
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values (1);

create index products_status_published_idx on public.products (status, published_at desc, id);
create index products_category_idx on public.products (category_id, status, published_at desc);
create index products_created_idx on public.products (created_at desc);
create index products_title_trgm_idx on public.products using gin (title_normalized extensions.gin_trgm_ops);
create index product_images_product_idx on public.product_images (product_id, display_order, created_at);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

create function public.set_published_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger products_published_at before insert or update on public.products
  for each row execute function public.set_published_at();

create function public.limit_product_images() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.products where id = new.product_id for update;
  if (select count(*) from public.product_images where product_id = new.product_id) >= 6 then
    raise exception 'image_limit_reached';
  end if;
  return new;
end $$;
create trigger product_images_limit before insert on public.product_images
  for each row execute function public.limit_product_images();

-- Saves a product and its contact atomically. Runs as the caller, so RLS applies.
create function public.save_product(
  p_id uuid, p_title text, p_description text, p_price numeric, p_is_negotiable boolean,
  p_condition public.product_condition, p_area text, p_category_id uuid,
  p_status public.product_status, p_contact_name text, p_contact_phone text, p_contact_whatsapp text
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into public.products (title, description, price, is_negotiable, condition, area, category_id, status)
    values (p_title, p_description, p_price, p_is_negotiable, p_condition, p_area, p_category_id, p_status)
    returning id into v_id;
  else
    update public.products set title = p_title, description = p_description, price = p_price,
      is_negotiable = p_is_negotiable, condition = p_condition, area = p_area,
      category_id = p_category_id, status = p_status
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'product_not_found'; end if;
  end if;

  insert into public.product_contacts (product_id, contact_name, contact_phone, contact_whatsapp)
  values (v_id, p_contact_name, p_contact_phone, p_contact_whatsapp)
  on conflict (product_id) do update set contact_name = excluded.contact_name,
    contact_phone = excluded.contact_phone, contact_whatsapp = excluded.contact_whatsapp;
  return v_id;
end $$;

create function public.set_main_image(p_image_id uuid) returns void
language sql security invoker set search_path = '' as $$
  with ranked as (
    select i.id, row_number() over (order by (i.id = p_image_id) desc, i.display_order, i.created_at) - 1 as position
    from public.product_images i
    where i.product_id = (select product_id from public.product_images where id = p_image_id)
  )
  update public.product_images i set display_order = ranked.position
  from ranked where i.id = ranked.id;
$$;

alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_contacts enable row level security;
alter table public.product_images enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.admins, public.categories, public.products, public.product_contacts,
  public.product_images, public.site_settings from anon, authenticated;
grant select on public.categories, public.products, public.product_contacts,
  public.product_images, public.site_settings to anon, authenticated;
grant select on public.admins to authenticated;
grant insert, update, delete on public.categories, public.products, public.product_contacts,
  public.product_images to authenticated;
grant update on public.site_settings to authenticated;

revoke all on function public.save_product(uuid, text, text, numeric, boolean, public.product_condition,
  text, uuid, public.product_status, text, text, text) from public, anon;
grant execute on function public.save_product(uuid, text, text, numeric, boolean, public.product_condition,
  text, uuid, public.product_status, text, text, text) to authenticated;
revoke all on function public.set_main_image(uuid) from public, anon;
grant execute on function public.set_main_image(uuid) to authenticated;

create policy "read own admin row" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create policy "read categories" on public.categories for select using (true);
create policy "read visible products" on public.products for select
  using (status in ('published', 'sold') or (select private.is_admin()));
create policy "read contacts of published products" on public.product_contacts for select
  using ((select private.is_admin()) or exists (
    select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy "read images of visible products" on public.product_images for select
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "read settings" on public.site_settings for select using (true);

create policy "admin insert" on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy "admin update" on public.categories for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin delete" on public.categories for delete to authenticated using ((select private.is_admin()));
create policy "admin insert" on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "admin update" on public.products for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin delete" on public.products for delete to authenticated using ((select private.is_admin()));
create policy "admin insert" on public.product_contacts for insert to authenticated with check ((select private.is_admin()));
create policy "admin update" on public.product_contacts for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin delete" on public.product_contacts for delete to authenticated using ((select private.is_admin()));
create policy "admin insert" on public.product_images for insert to authenticated with check ((select private.is_admin()));
create policy "admin update" on public.product_images for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin delete" on public.product_images for delete to authenticated using ((select private.is_admin()));
create policy "admin update" on public.site_settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
