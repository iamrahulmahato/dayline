begin;
select plan(25);

-- Two users. Profiles come from the auth trigger.
insert into auth.users (id, instance_id, aud, role, email)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@example.com'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ben@example.com');

select is(
  (select count(*)::int from public.profiles where id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')),
  2,
  'a profile is created for each new user'
);

-- Act as Ana.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

insert into public.tasks (id, title, due_on, due_at)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'Call the dentist', current_date, now() + interval '2 hours');

select ok(
  (select remind_at between now() + interval '119 minutes' and now() + interval '121 minutes'
   from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'a timed task is reminded at its due time'
);

insert into public.tasks (id, title, due_on)
values ('aaaaaaaa-0000-4000-8000-000000000002', 'Buy stamps', current_date);

select is(
  (select remind_at from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  null,
  'an untimed task has no reminder'
);

insert into public.tasks (id, title, due_on, due_at)
values ('aaaaaaaa-0000-4000-8000-000000000003', 'Already late', current_date, now() - interval '1 hour');

select is(
  (select remind_at from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
  null,
  'a task created in the past is not reminded'
);

select throws_ok(
  $$ insert into public.tasks (title, due_at) values ('No day', now()) $$,
  '23514',
  null,
  'a time without a day is rejected'
);

select throws_ok(
  $$ insert into public.tasks (title) values ('   ') $$,
  '23514',
  null,
  'a blank title is rejected'
);

select throws_ok(
  $$ update public.tasks set reminded_at = now() where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501',
  null,
  'users cannot write server-only columns'
);

-- Lead time moves pending reminders.
update public.profiles set remind_lead_minutes = 30 where id = '11111111-1111-4111-8111-111111111111';
select ok(
  (select remind_at between now() + interval '89 minutes' and now() + interval '91 minutes'
   from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'changing the lead time moves the reminder'
);

-- Completing.
update public.tasks set top_rank = 1 where id = 'aaaaaaaa-0000-4000-8000-000000000002';
update public.tasks set status = 'done' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
select ok(
  (select completed_at is not null and top_rank is null from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  'completing sets completed_at and frees the Top 3 slot'
);

update public.tasks set status = 'done' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is(
  (select remind_at from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  null,
  'completing cancels the reminder'
);

update public.tasks set status = 'open' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select ok(
  (select completed_at is null and remind_at is not null from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'reopening clears completed_at and re-arms the reminder'
);

-- Snooze writes remind_at explicitly; it is kept as written.
update public.tasks
set due_at = now() + interval '3 hours', due_on = current_date, remind_at = now() + interval '3 hours'
where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select ok(
  (select remind_at between now() + interval '179 minutes' and now() + interval '181 minutes'
   from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'an explicit snooze time ignores the lead time'
);

-- Top 3.
insert into public.tasks (id, title) values
  ('aaaaaaaa-0000-4000-8000-000000000004', 'First'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'Second'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'Third'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'Fourth');

select public.set_top_three(array[
  'aaaaaaaa-0000-4000-8000-000000000004',
  'aaaaaaaa-0000-4000-8000-000000000005',
  'aaaaaaaa-0000-4000-8000-000000000006'
]::uuid[]);
select public.set_top_three(array[
  'aaaaaaaa-0000-4000-8000-000000000006',
  'aaaaaaaa-0000-4000-8000-000000000004',
  'aaaaaaaa-0000-4000-8000-000000000005'
]::uuid[]);
select results_eq(
  $$ select title from public.tasks where top_rank is not null order by top_rank $$,
  array['Third', 'First', 'Second'],
  'set_top_three reorders without tripping the unique rank'
);

select throws_ok(
  $$ select public.set_top_three(array[
    'aaaaaaaa-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000005',
    'aaaaaaaa-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000007']::uuid[]) $$,
  '22023',
  null,
  'Top 3 refuses a fourth task'
);

select throws_ok(
  $$ update public.tasks set top_rank = 1 where id = 'aaaaaaaa-0000-4000-8000-000000000007' $$,
  '23505',
  null,
  'two tasks cannot share a rank'
);

-- Ben sees none of it and cannot change it.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.tasks), 0, 'other users cannot read the tasks');

update public.tasks set title = 'Hijacked' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000004';
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is(
  (select title from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'Call the dentist',
  'other users cannot update the task'
);
select is(
  (select count(*)::int from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000004'),
  1,
  'other users cannot delete the task'
);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.tasks (title, user_id) values ('Planted', '11111111-1111-4111-8111-111111111111') $$,
  '42501',
  null,
  'users cannot create tasks for someone else'
);

select throws_ok(
  $$ update public.profiles set telegram_chat_id = 42 where id = '22222222-2222-4222-8222-222222222222' $$,
  '42501',
  null,
  'users cannot link a Telegram chat themselves'
);

select throws_ok(
  $$ select * from public.claim_due_reminders(10) $$,
  '42501',
  null,
  'users cannot claim reminders'
);

-- The server claims due reminders once. Repeats are covered in planning.test.sql.
reset role;
update public.profiles set nag_minutes = 0 where id = '11111111-1111-4111-8111-111111111111';
update public.tasks set remind_at = now() - interval '1 minute' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
set local role service_role;

select is(
  (select count(*)::int from public.claim_due_reminders(10)),
  1,
  'the cron claims a due reminder'
);
select is(
  (select count(*)::int from public.claim_due_reminders(10)),
  0,
  'a claimed reminder is not claimed twice'
);
select ok(
  (select reminded_at is not null and remind_at is null from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'claiming records when the reminder went out'
);

reset role;
select throws_ok(
  $$ select public.configure_reminder_cron('not a url', 'short') $$,
  '22023',
  null,
  'cron setup validates its input'
);

select * from finish();
rollback;
