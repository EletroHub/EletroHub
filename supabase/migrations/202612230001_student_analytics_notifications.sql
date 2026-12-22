-- Student analytics: device registration and per-recipient push delivery reporting.
create table if not exists public.student_push_device_status (
  user_id uuid primary key references auth.users(id) on delete cascade,
  platform text not null default 'android',
  first_registered_at timestamptz not null default now(),
  last_registered_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.student_push_device_status enable row level security;
grant select on public.student_push_device_status to authenticated;
drop policy if exists "Admins can read student push device status" on public.student_push_device_status;
create policy "Admins can read student push device status"
  on public.student_push_device_status for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Students can read own push device status" on public.student_push_device_status;
create policy "Students can read own push device status"
  on public.student_push_device_status for select to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.student_notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null,
  entity_type text not null check (entity_type in ('study_material','global_resource')),
  entity_title text not null,
  subject_title text,
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid,
  platform text not null default 'android',
  status text not null check (status in ('accepted','failed')),
  provider_message_id text,
  error_message text,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(entity_id, subscription_id)
);
create index if not exists student_notification_deliveries_user_sent_idx
  on public.student_notification_deliveries(user_id, sent_at desc);
create index if not exists student_notification_deliveries_entity_idx
  on public.student_notification_deliveries(entity_id, status);
alter table public.student_notification_deliveries enable row level security;
grant select on public.student_notification_deliveries to authenticated;
drop policy if exists "Admins can read student notification deliveries" on public.student_notification_deliveries;
create policy "Admins can read student notification deliveries"
  on public.student_notification_deliveries for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

insert into public.student_push_device_status(user_id,platform,first_registered_at,last_registered_at,updated_at)
select user_id, coalesce(max(platform),'android'), min(created_at), max(updated_at), now()
from public.student_push_subscriptions
group by user_id
on conflict(user_id) do update set
  platform=excluded.platform,
  first_registered_at=least(public.student_push_device_status.first_registered_at,excluded.first_registered_at),
  last_registered_at=greatest(public.student_push_device_status.last_registered_at,excluded.last_registered_at),
  updated_at=now();

drop trigger if exists notify_students_on_global_resource_publish on public.global_study_resources;
create trigger notify_students_on_global_resource_publish
after insert or update of is_published on public.global_study_resources
for each row execute function public.notify_students_new_material();

alter table public.student_notification_deliveries drop constraint if exists student_notification_deliveries_status_check;
alter table public.student_notification_deliveries add constraint student_notification_deliveries_status_check check (status in ('accepted','failed','not_registered'));
create unique index if not exists student_notification_deliveries_no_device_unique on public.student_notification_deliveries(entity_id,user_id) where subscription_id is null;
