-- Public submissions: anyone can propose a listing, but it only becomes a real
-- product (and goes live) once an admin approves it. Mirrors the shape of
-- products/product_contacts/product_images so approval is a simple copy.

create type public.submission_status as enum ('pending', 'approved', 'rejected');

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 3 and 4000),
  price numeric(10, 2) check (price >= 0),
  is_negotiable boolean not null default false,
  condition public.product_condition not null,
  area text not null check (char_length(btrim(area)) between 2 and 80),
  category_id uuid not null references public.categories (id) on delete restrict,
  contact_name text check (char_length(contact_name) <= 80),
  contact_phone text not null check (contact_phone ~ '^\+20(1[0125][0-9]{8}|[2-9][0-9]{7,8})$'),
  contact_whatsapp text check (contact_whatsapp ~ '^\+201[0125][0-9]{8}$'),
  status public.submission_status not null default 'pending',
  reject_reason text check (char_length(reject_reason) <= 300),
  product_id uuid references public.products (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- Basic spam control without a paid captcha service: one pending submission per
-- phone number at a time. A new one is allowed again once the previous is
-- approved or rejected.
create unique index submissions_one_pending_per_phone
  on public.submissions (contact_phone) where status = 'pending';
create index submissions_status_idx on public.submissions (status, created_at);

create table public.submission_images (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  storage_path text not null unique,
  thumbnail_path text not null unique,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now()
);
create index submission_images_submission_idx
  on public.submission_images (submission_id, display_order, created_at);

create function public.limit_submission_images() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.submissions where id = new.submission_id for update;
  if (select count(*) from public.submission_images where submission_id = new.submission_id) >= 6 then
    raise exception 'image_limit_reached';
  end if;
  return new;
end $$;
create trigger submission_images_limit before insert on public.submission_images
  for each row execute function public.limit_submission_images();

-- Lets an anonymous visitor create a pending submission. Anon has no direct
-- table grants, so this runs with the function owner's privileges and always
-- forces status to 'pending' regardless of caller input.
create function public.submit_listing(
  p_title text, p_description text, p_price numeric, p_is_negotiable boolean,
  p_condition public.product_condition, p_area text, p_category_id uuid,
  p_contact_name text, p_contact_phone text, p_contact_whatsapp text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  insert into public.submissions (
    title, description, price, is_negotiable, condition, area, category_id,
    contact_name, contact_phone, contact_whatsapp
  ) values (
    p_title, p_description, p_price, p_is_negotiable, p_condition, p_area, p_category_id,
    p_contact_name, p_contact_phone, p_contact_whatsapp
  ) returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'phone_pending_exists';
end $$;
revoke all on function public.submit_listing(text, text, numeric, boolean, public.product_condition,
  text, uuid, text, text, text) from public;
grant execute on function public.submit_listing(text, text, numeric, boolean, public.product_condition,
  text, uuid, text, text, text) to anon, authenticated;

-- Records an uploaded submission image. Paths are rebuilt here (not trusted
-- from the caller) so a request can never point a row at a file outside its
-- own submission's folder, and only while that submission is still pending.
create function public.submit_listing_image(
  p_submission_id uuid, p_image_id uuid, p_extension text, p_display_order integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_base text;
begin
  if p_extension not in ('webp', 'jpg') then raise exception 'invalid_extension'; end if;
  if not exists (
    select 1 from public.submissions where id = p_submission_id and status = 'pending'
  ) then
    raise exception 'submission_not_found';
  end if;

  v_base := p_submission_id::text || '/' || p_image_id::text;
  insert into public.submission_images (id, submission_id, storage_path, thumbnail_path, display_order)
  values (p_image_id, p_submission_id, v_base || '.' || p_extension, v_base || '-thumb.' || p_extension, p_display_order);
end $$;
revoke all on function public.submit_listing_image(uuid, uuid, text, integer) from public;
grant execute on function public.submit_listing_image(uuid, uuid, text, integer) to anon, authenticated;

alter table public.submissions enable row level security;
alter table public.submission_images enable row level security;

revoke all on public.submissions, public.submission_images from anon, authenticated;
grant select, update on public.submissions to authenticated;
grant select, delete on public.submission_images to authenticated;

create policy "admin read submissions" on public.submissions for select to authenticated
  using ((select private.is_admin()));
create policy "admin update submissions" on public.submissions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin read submission images" on public.submission_images for select to authenticated
  using ((select private.is_admin()));
create policy "admin delete submission images" on public.submission_images for delete to authenticated
  using ((select private.is_admin()));

-- Private bucket: nothing here is public until an admin approves it and the
-- image is copied over to product-images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submission-images', 'submission-images', false, 1048576, array['image/webp', 'image/jpeg']);

create policy "anon upload submission images" on storage.objects for insert to anon
  with check (
    bucket_id = 'submission-images'
    and exists (
      select 1 from public.submissions s
      where s.status = 'pending' and s.id::text = (storage.foldername(name))[1]
    )
  );
create policy "admin read submission images storage" on storage.objects for select to authenticated
  using (bucket_id = 'submission-images' and (select private.is_admin()));
create policy "admin delete submission images storage" on storage.objects for delete to authenticated
  using (bucket_id = 'submission-images' and (select private.is_admin()));
