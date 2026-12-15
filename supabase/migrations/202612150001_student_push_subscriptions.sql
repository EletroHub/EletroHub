create table if not exists public.student_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_push_subscriptions_user_id_idx on public.student_push_subscriptions(user_id);
alter table public.student_push_subscriptions enable row level security;
drop policy if exists "Students can view own push subscriptions" on public.student_push_subscriptions;
create policy "Students can view own push subscriptions" on public.student_push_subscriptions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Students can register own push subscriptions" on public.student_push_subscriptions;
create policy "Students can register own push subscriptions" on public.student_push_subscriptions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Students can update own push subscriptions" on public.student_push_subscriptions;
create policy "Students can update own push subscriptions" on public.student_push_subscriptions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Students can delete own push subscriptions" on public.student_push_subscriptions;
create policy "Students can delete own push subscriptions" on public.student_push_subscriptions for delete to authenticated using (auth.uid() = user_id);
