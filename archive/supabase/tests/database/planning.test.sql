begin;
select plan(22);

insert into auth.users (id, instance_id, aud, role, email)
values
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cy@example.com'),
  ('44444444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'di@example.com');

select results_eq(
  $$ select day_start_minutes, day_end_minutes, nag_minutes, review_minutes
     from public.profiles where id = '33333333-3333-4333-8333-333333333333' $$,
  $$ values (480::smallint, 1320::smallint, 15::smallint, 1260::smallint) $$,
  'new profiles plan 08:00-22:00, repeat reminders every 15 min, check in at 21:00'
);

-- As Cy.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

update public.profiles
set day_start_minutes = 420, day_end_minutes = 1380, nag_minutes = 10, review_minutes = 1200
where id = '33333333-3333-4333-8333-333333333333';
select results_eq(
  $$ select day_start_minutes, day_end_minutes, nag_minutes, review_minutes
     from public.profiles where id = '33333333-3333-4333-8333-333333333333' $$,
  $$ values (420::smallint, 1380::smallint, 10::smallint, 1200::smallint) $$,
  'users set their own day window and reminder settings'
);

select throws_ok(
  $$ update public.profiles set day_start_minutes = 1000, day_end_minutes = 1020
     where id = '33333333-3333-4333-8333-333333333333' $$,
  '23514',
  null,
  'a day shorter than an hour is rejected'
);

select throws_ok(
  $$ update public.profiles set review_sent_on = current_date where id = '33333333-3333-4333-8333-333333333333' $$,
  '42501',
  null,
  'users cannot mark the check-in as sent'
);

select throws_ok(
  $$ update public.tasks set nag_count = 0 $$,
  '42501',
  null,
  'users cannot reset the reminder count'
);

insert into public.tasks (id, title, due_on, due_at)
values ('cccccccc-0000-4000-8000-000000000001', 'Call the bank', current_date, now() + interval '1 hour');

-- Repeats: the cron claims the reminder and schedules the next one.
reset role;
update public.tasks set remind_at = now() - interval '1 minute' where id = 'cccccccc-0000-4000-8000-000000000001';
set local role service_role;

select results_eq(
  $$ select repeat_number, repeats_on from public.claim_due_reminders(10) $$,
  $$ values (0::smallint, true) $$,
  'the first reminder is repeat 0, with repeats on'
);

reset role;
select ok(
  (select remind_at between now() + interval '9 minutes' and now() + interval '11 minutes' and nag_count = 1
   from public.tasks where id = 'cccccccc-0000-4000-8000-000000000001'),
  'the next reminder is scheduled one repeat interval later'
);

update public.tasks set remind_at = now() - interval '1 minute', nag_count = 3
where id = 'cccccccc-0000-4000-8000-000000000001';
set local role service_role;
select results_eq(
  $$ select repeat_number from public.claim_due_reminders(10) $$,
  $$ values (3::smallint) $$,
  'the third repeat goes out'
);
reset role;
select ok(
  (select remind_at is null and nag_count = 4 from public.tasks where id = 'cccccccc-0000-4000-8000-000000000001'),
  'reminders stop after three repeats'
);

-- A new time starts the count again.
update public.tasks set due_at = now() + interval '2 hours' where id = 'cccccccc-0000-4000-8000-000000000001';
select ok(
  (select nag_count = 0 and remind_at is not null from public.tasks where id = 'cccccccc-0000-4000-8000-000000000001'),
  'changing the time resets the count and re-arms the reminder'
);

-- Repeats off: one reminder only.
update public.profiles set nag_minutes = 0 where id = '33333333-3333-4333-8333-333333333333';
update public.tasks set remind_at = now() - interval '1 minute' where id = 'cccccccc-0000-4000-8000-000000000001';
set local role service_role;
select results_eq(
  $$ select repeats_on from public.claim_due_reminders(10) $$,
  $$ values (false) $$,
  'with repeats off the claim says so'
);
reset role;
select is(
  (select remind_at from public.tasks where id = 'cccccccc-0000-4000-8000-000000000001'),
  null,
  'with repeats off no second reminder is scheduled'
);

-- Evening check-in.
update public.profiles set review_minutes = 0, review_sent_on = null, timezone = 'UTC'
where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set review_minutes = null where id = '44444444-4444-4444-8444-444444444444';
insert into public.tasks (user_id, title, due_on) values
  ('33333333-3333-4333-8333-333333333333', 'Pay rent', current_date),
  ('33333333-3333-4333-8333-333333333333', 'Old thing', current_date - 3);

set local role service_role;
select results_eq(
  $$ select user_id, open_count from public.claim_due_reviews(50)
     where user_id in ('33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444') $$,
  $$ values ('33333333-3333-4333-8333-333333333333'::uuid, 3) $$,
  'the check-in counts open tasks from today and earlier, and skips users who turned it off'
);
select is(
  (select count(*)::integer from public.claim_due_reviews(50)
   where user_id = '33333333-3333-4333-8333-333333333333'),
  0,
  'the check-in goes out once a day'
);
reset role;

select throws_ok(
  $$ set local role authenticated; select * from public.claim_due_reviews(10) $$,
  '42501',
  null,
  'users cannot claim check-ins'
);
reset role;

-- Focus sessions.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
insert into public.focus_sessions (task_id, started_at, minutes)
values ('cccccccc-0000-4000-8000-000000000001', now() - interval '30 minutes', 25);
select is(
  (select count(*)::integer from public.focus_sessions),
  1,
  'users record focus sessions on their own tasks'
);

select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.focus_sessions (task_id, started_at, minutes)
     values ('cccccccc-0000-4000-8000-000000000001', now(), 10) $$,
  '42501',
  null,
  'a session cannot point at someone else''s task'
);
select is(
  (select count(*)::integer from public.focus_sessions),
  0,
  'other users cannot read focus sessions'
);

-- Stats: tasks done yesterday and the day before, then a gap.
reset role;
insert into public.tasks (user_id, title, status, completed_at) values
  ('33333333-3333-4333-8333-333333333333', 'Done yesterday', 'done', now() - interval '1 day'),
  ('33333333-3333-4333-8333-333333333333', 'Done 2 days ago', 'done', now() - interval '2 days'),
  ('33333333-3333-4333-8333-333333333333', 'Done 4 days ago', 'done', now() - interval '4 days');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(
  (select (public.my_stats() ->> 'streak_before_today')::integer),
  2,
  'the streak counts days in a row up to yesterday and stops at a gap'
);
select is(
  (select (public.my_stats() -> 'focus' ->> ((now() - interval '30 minutes') at time zone 'UTC')::date::text)::integer),
  25,
  'stats add up focus minutes per day'
);

-- Time zones are checked when written, so reads can trust them.
select throws_ok(
  $$ update public.profiles set timezone = 'Mars/Base' where id = '33333333-3333-4333-8333-333333333333' $$,
  '23514',
  null,
  'an unknown time zone is refused'
);
select lives_ok(
  $$ update public.profiles set timezone = 'Asia/Kolkata' where id = '33333333-3333-4333-8333-333333333333' $$,
  'a real time zone is accepted'
);

select * from finish();
rollback;
