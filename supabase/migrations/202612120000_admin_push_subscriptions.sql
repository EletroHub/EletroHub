-- Admin Web Push subscription storage and protected runtime-secret accessor.
-- VAPID private/public keys and webhook secret are stored in Supabase Vault,
-- never in the client bundle or source control.

create extension if not exists pg_net with schema extensions;

create table if not exists public.admin_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_push_subscriptions enable row level security;

drop policy if exists "Admins manage their push subscriptions" on public.admin_push_subscriptions;
create policy "Admins manage their push subscriptions"
on public.admin_push_subscriptions
for all
to authenticated
using (
  admin_user_id = auth.uid()
  and coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin'
)
with check (
  admin_user_id = auth.uid()
  and coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin'
);

create or replace function public.get_push_runtime_secrets()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, vault, auth
as $$
declare
  v_private text;
  v_public text;
  v_webhook text;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select decrypted_secret into v_private from vault.decrypted_secrets where name = 'web_push_vapid_private_key' limit 1;
  select decrypted_secret into v_public from vault.decrypted_secrets where name = 'web_push_vapid_public_key' limit 1;
  select decrypted_secret into v_webhook from vault.decrypted_secrets where name = 'web_push_webhook_secret' limit 1;
  if v_private is null or v_public is null or v_webhook is null then
    raise exception 'Push secrets are not configured';
  end if;
  return jsonb_build_object(
    'vapid_private_key',v_private,
    'vapid_public_key',v_public,
    'webhook_secret',v_webhook
  );
end;
$$;

revoke all on function public.get_push_runtime_secrets() from public, anon, authenticated;
grant execute on function public.get_push_runtime_secrets() to service_role;
