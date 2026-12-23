alter table public.student_push_subscriptions
  drop constraint if exists student_push_subscriptions_platform_check;

alter table public.student_push_subscriptions
  add constraint student_push_subscriptions_platform_check
  check (platform in ('android', 'ios', 'web'));
