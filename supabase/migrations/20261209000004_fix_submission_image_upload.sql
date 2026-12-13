-- The "anon upload submission images" storage policy checks that the
-- submission is still pending via a subquery on public.submissions, but anon
-- was never granted select on that table, so the subquery fails with
-- "permission denied for table submissions" instead of just filtering rows.
-- Every image upload from the public submission form was failing because of
-- this, silently (the client swallows the error), leaving submissions with
-- no photos. Fix: check it through a security definer helper, same pattern
-- as private.is_admin(), so the policy can verify it without granting anon
-- any read access to the submissions table itself.
create function private.is_pending_submission(p_submission_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submissions where id = p_submission_id and status = 'pending'
  );
$$;
revoke all on function private.is_pending_submission(uuid) from public;
grant execute on function private.is_pending_submission(uuid) to anon, authenticated;

drop policy "anon upload submission images" on storage.objects;
create policy "anon upload submission images" on storage.objects for insert to anon
  with check (
    bucket_id = 'submission-images'
    and (select private.is_pending_submission(((storage.foldername(name))[1])::uuid))
  );
