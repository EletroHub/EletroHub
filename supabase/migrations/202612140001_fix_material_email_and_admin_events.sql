-- Repair the material-email webhook authentication and ensure new student registrations
-- create a name-based administrator notification.
create or replace function public.get_material_email_webhook_secret()
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
declare v_secret text;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'webvault_material_email_webhook_secret'
  limit 1;
  if v_secret is null then
    raise exception 'Material email webhook secret is missing';
  end if;
  return v_secret;
end;
$$;
revoke all on function public.get_material_email_webhook_secret() from public, anon, authenticated;
grant execute on function public.get_material_email_webhook_secret() to service_role;

create or replace function public.notify_admin_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_name text;
begin
  if tg_table_name = 'student_registration_requests' then
    insert into public.admin_notifications(event_type,title,body,related_id)
    values ('student_registration',
      'Regjistrim i ri: ' || coalesce(new.full_name,'Student'),
      coalesce(new.full_name,'Student') || ' kërkon të regjistrohet.',
      new.id);
  elsif tg_table_name = 'student_profiles' then
    insert into public.admin_notifications(event_type,title,body,related_id)
    values ('student_registration',
      'Student i ri: ' || coalesce(new.full_name,'Student'),
      coalesce(new.full_name,'Student') || ' u regjistrua në ' || coalesce(new.branch,'degën e papërcaktuar') || ', viti ' || coalesce(new.study_year::text,'—') || '.',
      new.user_id);
  elsif tg_table_name = 'chat_messages' and coalesce(new.sender_role,'') <> 'admin' then
    select c.full_name into v_name from public.chat_conversations c where c.id = new.conversation_id;
    insert into public.admin_notifications(event_type,title,body,related_id)
    values ('student_message',
      'Mesazh nga ' || coalesce(v_name,'Student'),
      coalesce(v_name,'Student') || ' të dërgoi një mesazh të ri.',
      new.conversation_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_admin_student_profile on public.student_profiles;
create trigger trg_notify_admin_student_profile
after insert on public.student_profiles
for each row execute function public.notify_admin_event();
