-- Super To-Do schema.
-- Tables: profiles, tasks, push_subscriptions, telegram_link_codes.
-- Every user-facing table has row level security; the app server uses the
-- secret key only for reminders, Telegram, and push subscription upserts.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Shared trigger: keep updated_at current ----------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  remind_lead_minutes smallint not null default 0
    check (remind_lead_minutes in (0, 5, 10, 15, 30, 60)),
  telegram_chat_id bigint unique,
  telegram_username text check (char_length(telegram_username) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

create policy "profiles: update own" on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Telegram fields are written only by the server after the bot confirms the chat.
grant update (display_name, timezone, remind_lead_minutes) on public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Tasks ---------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  notes text not null default '' check (char_length(notes) <= 5000),
  status text not null default 'open' check (status in ('open', 'done')),
  priority text not null default 'low' check (priority in ('high', 'medium', 'low')),
  -- The calendar day in the user's time zone. Set for every dated task.
  due_on date,
  -- The exact time, only for tasks with a time. Reminders fire from this.
  due_at timestamptz,
  estimate_minutes smallint check (estimate_minutes between 1 and 1440),
  -- [{ "id": uuid, "title": text, "done": boolean }], validated by the API.
  steps jsonb not null default '[]'::jsonb,
  top_rank smallint check (top_rank between 1 and 3),
  remind_at timestamptz,
  reminded_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_due_at_has_day check (due_at is null or due_on is not null),
  constraint tasks_done_has_time check ((status = 'done') = (completed_at is not null)),
  constraint tasks_top_is_open check (top_rank is null or status = 'open'),
  constraint tasks_steps_shape check (
    jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 50
  )
);

create index tasks_user_open_idx on public.tasks (user_id, due_on) where status = 'open';
create index tasks_user_done_idx on public.tasks (user_id, completed_at desc) where status = 'done';
create index tasks_remind_idx on public.tasks (remind_at) where remind_at is not null;
create unique index tasks_user_top_rank_key on public.tasks (user_id, top_rank)
where top_rank is not null;

-- Keeps status fields consistent and schedules the next reminder.
-- A reminder is armed when a task is created or its due time changes, and
-- re-armed when a done task is reopened. A remind_at written explicitly
-- (snooze, or the cron claiming a reminder) is kept as written.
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
  elsif new.remind_at is distinct from old.remind_at then
    rearm := false;
  else
    rearm := new.due_at is distinct from old.due_at or old.status = 'done';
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

create trigger tasks_before_write
before insert or update on public.tasks
for each row execute function public.tasks_before_write();

create trigger tasks_touch_updated_at
before update on public.tasks
for each row execute function public.touch_updated_at();

alter table public.tasks enable row level security;

create policy "tasks: read own" on public.tasks
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "tasks: insert own" on public.tasks
for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "tasks: update own" on public.tasks
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "tasks: delete own" on public.tasks
for delete to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.tasks from anon, authenticated;
grant select, delete on public.tasks to authenticated;
grant insert (id, title, notes, status, priority, due_on, due_at, estimate_minutes, steps, top_rank)
  on public.tasks to authenticated;
grant update (title, notes, status, priority, due_on, due_at, estimate_minutes, steps, top_rank, remind_at)
  on public.tasks to authenticated;

-- When the reminder lead time changes, move reminders that haven't fired yet.
create or replace function public.profiles_after_lead_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tasks t
  set remind_at = t.due_at - make_interval(mins => new.remind_lead_minutes)
  where t.user_id = new.id
    and t.status = 'open'
    and t.remind_at is not null
    and t.due_at > now();
  return new;
end;
$$;

create trigger profiles_after_lead_change
after update of remind_lead_minutes on public.profiles
for each row
when (old.remind_lead_minutes is distinct from new.remind_lead_minutes)
execute function public.profiles_after_lead_change();

-- Reorders Top 3 in one transaction so the unique rank index never trips.
create or replace function public.set_top_three(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(array_length(p_ids, 1), 0) > 3 then
    raise exception 'Top 3 holds at most three tasks' using errcode = '22023';
  end if;

  update public.tasks
  set top_rank = null
  where user_id = (select auth.uid()) and top_rank is not null;

  update public.tasks t
  set top_rank = x.ord
  from unnest(p_ids) with ordinality as x(id, ord)
  where t.id = x.id
    and t.user_id = (select auth.uid())
    and t.status = 'open';
end;
$$;

revoke all on function public.set_top_three(uuid[]) from public, anon;
grant execute on function public.set_top_three(uuid[]) to authenticated;

-- Push subscriptions ----------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push: read own" on public.push_subscriptions
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "push: delete own" on public.push_subscriptions
for delete to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- Telegram link codes (server only) -------------------------------------------
create table public.telegram_link_codes (
  code text primary key check (char_length(code) between 16 and 64),
  user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);

alter table public.telegram_link_codes enable row level security;
revoke all on public.telegram_link_codes from anon, authenticated;

-- Reminders (server only) -----------------------------------------------------
-- Claims due reminders so each fires once, even if two cron calls overlap.
create or replace function public.claim_due_reminders(p_limit integer default 100)
returns table (
  task_id uuid,
  user_id uuid,
  title text,
  due_at timestamptz,
  remind_at timestamptz,
  timezone text,
  telegram_chat_id bigint
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select t.id, t.remind_at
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
    set remind_at = null, reminded_at = now()
    from due
    where t.id = due.id
    returning t.id, t.user_id, t.title, t.due_at, due.remind_at
  )
  select c.id, c.user_id, c.title, c.due_at, c.remind_at,
         coalesce(p.timezone, 'UTC'), p.telegram_chat_id
  from claimed c
  left join public.profiles p on p.id = c.user_id;
$$;

revoke all on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

-- Stores the reminder endpoint and its secret in Vault and schedules a
-- pg_cron job that calls it every minute. Run by `npm run setup:cron`.
create or replace function public.configure_reminder_cron(p_url text, p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret_id uuid;
begin
  if p_url !~ '^https?://' or char_length(p_secret) < 32 then
    raise exception 'A full URL and a secret of at least 32 characters are required'
      using errcode = '22023';
  end if;

  select id into secret_id from vault.secrets where name = 'super_todo_reminders_url';
  if secret_id is null then
    perform vault.create_secret(p_url, 'super_todo_reminders_url', 'Super To-Do reminder endpoint');
  else
    perform vault.update_secret(secret_id, p_url, 'super_todo_reminders_url');
  end if;

  secret_id := null;
  select id into secret_id from vault.secrets where name = 'super_todo_reminders_secret';
  if secret_id is null then
    perform vault.create_secret(p_secret, 'super_todo_reminders_secret', 'Bearer token for the reminder endpoint');
  else
    perform vault.update_secret(secret_id, p_secret, 'super_todo_reminders_secret');
  end if;

  perform cron.schedule(
    'super-todo-reminders',
    '* * * * *',
    $cron$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'super_todo_reminders_url'),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            select decrypted_secret from vault.decrypted_secrets where name = 'super_todo_reminders_secret'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 25000
      );
    $cron$
  );
end;
$$;

revoke all on function public.configure_reminder_cron(text, text) from public, anon, authenticated;
grant execute on function public.configure_reminder_cron(text, text) to service_role;
