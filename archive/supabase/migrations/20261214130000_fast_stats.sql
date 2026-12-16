-- my_stats() runs on every app load. Checking the profile's zone against
-- pg_catalog.pg_timezone_names there cost about 30 ms per call, because that
-- view reads the whole zone database. Check zones once, when they're written,
-- and let my_stats() trust the stored value.

create function public.is_time_zone(p_zone text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform '2000-01-01 00:00:00+00'::timestamptz at time zone p_zone;
  return true;
exception
  when invalid_parameter_value then
    return false;
end;
$$;

-- Rows written before this check existed fall back to UTC.
update public.profiles set timezone = 'UTC' where not public.is_time_zone(timezone);

alter table public.profiles
  add constraint profiles_timezone_valid check (public.is_time_zone(timezone));

create or replace function public.my_stats()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select coalesce(
      (select p.timezone from public.profiles p where p.id = (select auth.uid())),
      'UTC'
    ) as tz
  ),
  local_today as (
    select (now() at time zone (select tz from me))::date as d
  ),
  done_days as (
    select distinct (t.completed_at at time zone (select tz from me))::date as day
    from public.tasks t
    where t.user_id = (select auth.uid())
      and t.status = 'done'
      and t.completed_at > now() - interval '400 days'
  ),
  before_today as (
    select (select d from local_today) - day as ago
    from done_days
    where day < (select d from local_today)
  ),
  streak as (
    select count(*)::integer as n
    from (select ago, row_number() over (order by ago) as rn from before_today) x
    where ago = rn
  ),
  focus as (
    select (f.started_at at time zone (select tz from me))::date as day,
           sum(f.minutes)::integer as minutes
    from public.focus_sessions f
    where f.user_id = (select auth.uid())
      and f.started_at > now() - interval '8 days'
    group by 1
  )
  select jsonb_build_object(
    'streak_before_today', (select n from streak),
    'focus', coalesce((select jsonb_object_agg(day::text, minutes) from focus), '{}'::jsonb)
  );
$$;
