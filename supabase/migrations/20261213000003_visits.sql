-- Visitor statistics for the dashboard, without cookies or third-party analytics.
-- A visitor is a one-way hash of (day, IP, browser) computed by the app, so no IP is stored and
-- the same person counts once per day. Days are Cairo days.

create table public.daily_visitors (
  day date not null,
  visitor text not null check (visitor ~ '^[0-9a-f]{32}$'),
  views integer not null default 1 check (views > 0),
  primary key (day, visitor)
);

create table public.daily_product_views (
  day date not null,
  product_id uuid not null references public.products (id) on delete cascade,
  views integer not null default 1 check (views > 0),
  primary key (day, product_id)
);
create index daily_product_views_product_idx on public.daily_product_views (product_id);

alter table public.daily_visitors enable row level security;
alter table public.daily_product_views enable row level security;
revoke all on public.daily_visitors, public.daily_product_views from anon, authenticated;
grant select on public.daily_visitors, public.daily_product_views to authenticated;
create policy "admin read" on public.daily_visitors for select to authenticated
  using ((select private.is_admin()));
create policy "admin read" on public.daily_product_views for select to authenticated
  using ((select private.is_admin()));

-- Called by the app for every public page view. Anyone can call it (that is the point), but it
-- can only add one view, and only to a published product.
create function public.record_visit(p_visitor text, p_product_id uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Africa/Cairo')::date;
begin
  if p_visitor !~ '^[0-9a-f]{32}$' then raise exception 'invalid_visitor'; end if;

  insert into public.daily_visitors (day, visitor) values (v_day, p_visitor)
  on conflict (day, visitor) do update set views = public.daily_visitors.views + 1;

  if p_product_id is not null
    and exists (select 1 from public.products where id = p_product_id and status = 'published') then
    insert into public.daily_product_views (day, product_id) values (v_day, p_product_id)
    on conflict (day, product_id) do update set views = public.daily_product_views.views + 1;
  end if;
end $$;
revoke all on function public.record_visit(text, uuid) from public;
grant execute on function public.record_visit(text, uuid) to anon, authenticated;

-- Visitors and page views per day for the last p_days days, today included, zeros filled in.
-- Runs as the caller, so only an admin sees real numbers (RLS). Summing visitors over several
-- days counts a returning person once per day: the hash changes daily by design, so a person
-- cannot be followed across days.
create function public.visit_stats(p_days integer)
returns table (day date, visitors integer, views integer)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select generate_series(
      (now() at time zone 'Africa/Cairo')::date - (least(greatest(p_days, 1), 365) - 1),
      (now() at time zone 'Africa/Cairo')::date,
      interval '1 day'
    )::date as day
  )
  select days.day, count(v.visitor)::integer, coalesce(sum(v.views), 0)::integer
  from days left join public.daily_visitors v on v.day = days.day
  group by days.day
  order by days.day;
$$;
revoke all on function public.visit_stats(integer) from public, anon;
grant execute on function public.visit_stats(integer) to authenticated;

-- Most viewed products over the last p_days days.
create function public.top_viewed_products(p_days integer, p_limit integer default 10)
returns table (product_id uuid, title text, views integer)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.title, sum(d.views)::integer
  from public.daily_product_views d join public.products p on p.id = d.product_id
  where d.day > (now() at time zone 'Africa/Cairo')::date - least(greatest(p_days, 1), 365)
  group by p.id, p.title
  order by 3 desc, p.title
  limit least(greatest(p_limit, 1), 50);
$$;
revoke all on function public.top_viewed_products(integer, integer) from public, anon;
grant execute on function public.top_viewed_products(integer, integer) to authenticated;
