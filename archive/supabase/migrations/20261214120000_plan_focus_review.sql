-- Planning, repeat reminders, the evening check-in, focus sessions, and stats.

-- Profiles ------------------------------------------------------------------
-- The day window the timeline plans into, how often reminders repeat, and
-- when the evening check-in goes out (null turns it off).
alter table public.profiles
  add column day_start_minutes smallint not null default 480
    check (day_start_minutes between 0 and 1380),
  add column day_end_minutes smallint not null default 1320
    check (day_end_minutes between 60 and 1440),
  add column nag_minutes smallint not null default 15
    check (nag_minutes in (0, 10, 15, 30, 60)),
  add column review_minutes smallint default 1260
    check (review_minutes between 0 and 1439),
  add column review_sent_on date;

alter table public.profiles
  add constraint profiles_day_window check (day_end_minutes - day_start_minutes >= 60);

grant update (day_start_minutes, day_end_minutes, nag_minutes, review_minutes)
  on public.profiles to authenticated;

-- Tasks ---------------------------------------------------------------------
-- Reminders sent since the task's time was last set. Server only.
alter table public.tasks
  add column nag_count smallint not null default 0;

create or replace function public.tasks_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  lead_minutes smallint;
  rearm boolean;
begin
  if new.status = 'done' then
    if new.completed_at is null then
      new.completed_at := now();
    end if;
    new.top_rank := null;
    new.remind_at := null;
    return new;
  end if;

  new.completed_at := null;

  if tg_op = 'INSERT' then
    rearm := true;
    new.nag_count := 0;
  else
    -- A new time, or a reopened task, starts the reminder count again.
    if new.due_at is distinct from old.due_at or old.status = 'done' then
      new.nag_count := 0;
    end if;
    if new.remind_at is distinct from old.remind_at then
      rearm := false;
    else
      rearm := new.due_at is distinct from old.due_at or old.status = 'done';
    end if;
  end if;

  if rearm then
    if new.due_at is null or new.due_at <= now() then
      new.remind_at := null;
    else
      select p.remind_lead_minutes into lead_minutes
      from public.profiles p
      where p.id = new.user_id;
      new.remind_at := new.due_at - make_interval(mins => coalesce(lead_minutes, 0));
    end if;
  end if;

  return new;
end;
$$;

-- Reminders -------------------------------------------------------------------
-- Claims due reminders so each fires once. When the user has repeats on,
-- the next reminder is scheduled right away, up to three repeats.
drop function public.claim_due_reminders(integer);

create function public.claim_due_reminders(p_limit integer default 100)
returns table (
  task_id uuid,
  user_id uuid,
  title text,
  due_at timestamptz,
  remind_at timestamptz,
  timezone text,
  telegram_chat_id bigint,
  repeat_number smallint,
  repeats_on boolean
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select t.id, t.remind_at, t.nag_count
    from public.tasks t
    where t.remind_at is not null
      and t.remind_at <= now()
      and t.status = 'open'
    order by t.remind_at
    limit greatest(1, least(p_limit, 500))
    for update skip locked
  ),
  claimed as (
    update public.tasks t
    set remind_at = case
          when coalesce((select p.nag_minutes from public.profiles p where p.id = t.user_id), 0) > 0
               and due.nag_count < 3
            then now() + make_interval(
              mins => (select p.nag_minutes from public.profiles p where p.id = t.user_id)
            )
          else null
        end,
        nag_count = due.nag_count + 1,
        reminded_at = now()
    from due
    where t.id = due.id
    returning t.id, t.user_id, t.title, t.due_at, due.remind_at, due.nag_count
  )
  select c.id, c.user_id, c.title, c.due_at, c.remind_at,
         coalesce(p.timezone, 'UTC'), p.telegram_chat_id,
         c.nag_count, coalesce(p.nag_minutes, 0) > 0
  from claimed c
  left join public.profiles p on p.id = c.user_id;
$$;

revoke all on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

-- Evening check-in ------------------------------------------------------------
-- Once per local day, after the user's check-in time. Two overlapping cron
-- calls can't both claim it: the second update finds review_sent_on set.
create function public.claim_due_reviews(p_limit integer default 200)
returns table (
  user_id uuid,
  timezone text,
  telegram_chat_id bigint,
  local_day date,
  open_count integer
)
language sql
security definer
set search_path = ''
as $$
  with zones as (
    select p.id, (now() at time zone p.timezone) as local_now
    from public.profiles p
    where p.review_minutes is not null
      and p.timezone in (select z.name from pg_catalog.pg_timezone_names z)
  ),
  due as (
    select z.id, z.local_now::date as local_day
    from zones z
    join public.profiles p on p.id = z.id
    where extract(hour from z.local_now) * 60 + extract(minute from z.local_now) >= p.review_minutes
      and p.review_sent_on is distinct from z.local_now::date
    limit greatest(1, least(p_limit, 1000))
  ),
  marked as (
    update public.profiles p
    set review_sent_on = due.local_day
    from due
    where p.id = due.id
      and p.review_sent_on is distinct from due.local_day
    returning p.id, p.timezone, p.telegram_chat_id, due.local_day
  )
  select m.id, m.timezone, m.telegram_chat_id, m.local_day,
         (select count(*)::integer
          from public.tasks t
          where t.user_id = m.id and t.status = 'open' and t.due_on <= m.local_day)
  from marked m;
$$;

revoke all on function public.claim_due_reviews(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reviews(integer) to service_role;

-- Focus sessions --------------------------------------------------------------
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  started_at timestamptz not null,
  minutes smallint not null check (minutes between 1 and 600),
  created_at timestamptz not null default now()
);

create index focus_sessions_user_idx on public.focus_sessions (user_id, started_at desc);

alter table public.focus_sessions enable row level security;

create policy "focus: read own" on public.focus_sessions
for select to authenticated
using ((select auth.uid()) = user_id);

-- A session may only point at the user's own task.
create policy "focus: insert own" on public.focus_sessions
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    task_id is null
    or exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = (select auth.uid())
    )
  )
);

create policy "focus: delete own" on public.focus_sessions
for delete to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.focus_sessions from anon, authenticated;
grant select, delete on public.focus_sessions to authenticated;
grant insert (id, task_id, started_at, minutes) on public.focus_sessions to authenticated;

-- Stats -----------------------------------------------------------------------
-- Days in a row with at least one task done, up to yesterday (the app adds
-- today), and focus minutes per local day for the last week.
create function public.my_stats()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select coalesce(
      (select p.timezone
       from public.profiles p
       where p.id = (select auth.uid())
         and p.timezone in (select z.name from pg_catalog.pg_timezone_names z)),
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

revoke all on function public.my_stats() from public, anon;
grant execute on function public.my_stats() to authenticated;
