create extension if not exists pg_net with schema extensions;

-- WebStudentor admin Web Push dispatch.
-- Store WEB_PUSH_WEBHOOK_SECRET in Supabase Vault before applying this migration.
-- Set WEB_PUSH_WEBHOOK_SECRET, VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY as Edge Function secrets.

create or replace function public.dispatch_admin_push_notification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, vault, net
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'web_push_webhook_secret'
  limit 1;

  if v_secret is null then
    raise warning 'WebStudentor push webhook secret is missing';
    return new;
  end if;

  perform net.http_post(
    url := 'https://zkilgsdhlrwpwopqnede.supabase.co/functions/v1/send-admin-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', v_secret
    ),
    body := jsonb_build_object(
      'title', new.title,
      'body', new.body,
      'event_type', new.event_type,
      'related_id', new.related_id
    ),
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;

drop trigger if exists trg_dispatch_admin_push_notification on public.admin_notifications;
create trigger trg_dispatch_admin_push_notification
after insert on public.admin_notifications
for each row execute function public.dispatch_admin_push_notification();

revoke all on function public.dispatch_admin_push_notification() from public, anon, authenticated;
