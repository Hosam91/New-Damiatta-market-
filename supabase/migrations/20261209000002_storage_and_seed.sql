insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 1048576, array['image/webp', 'image/jpeg']);

create policy "admin read product images" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()));
create policy "admin upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.is_admin()));
create policy "admin update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()))
  with check (bucket_id = 'product-images' and (select private.is_admin()));
create policy "admin delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()));

insert into public.categories (name, slug) values
  ('أثاث ومفروشات', 'furniture'),
  ('أجهزة كهربائية', 'appliances'),
  ('موبايلات وتابلت', 'mobiles'),
  ('كمبيوتر ولابتوب', 'computers'),
  ('مستلزمات الأطفال', 'kids'),
  ('دراجات ورياضة', 'sports'),
  ('ملابس وإكسسوارات', 'fashion'),
  ('متنوعات', 'other');
