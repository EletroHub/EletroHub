alter table public.study_subjects
  add column if not exists branch text not null default 'Inxhinieri Elektronike',
  add column if not exists study_year smallint not null default 1;

update public.study_subjects
set branch = 'Inxhinieri Elektronike', study_year = 1
where branch is null or btrim(branch) = '';

create index if not exists study_subjects_branch_year_semester_idx
  on public.study_subjects (branch, study_year, semester, sort_order)
  where is_active = true;

create or replace function public.ensure_student_profile()
returns public.student_profiles
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'auth'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_name text;
  v_branch text;
  v_year smallint;
  v_profile public.student_profiles;
begin
  if v_user_id is null then
    raise exception 'Duhet të jesh i identifikuar.' using errcode = '42501';
  end if;

  select lower(u.email),
         coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
                  split_part(lower(u.email), '@', 1)),
         case
           when u.raw_user_meta_data ->> 'branch' in (
             'Inxhinieri Informatike',
             'Inxhinieri Elektronike',
             'Inxhinieri Telekomunikacioni',
             'Inxhinieri Elektrike'
           ) then u.raw_user_meta_data ->> 'branch'
           else 'E papërcaktuar'
         end,
         case
           when coalesce(u.raw_user_meta_data ->> 'study_year', '') in ('1','2','3')
             then (u.raw_user_meta_data ->> 'study_year')::smallint
           else 1
         end
    into v_email, v_name, v_branch, v_year
  from auth.users u
  where u.id = v_user_id;

  if v_email is null then
    raise exception 'Email-i i llogarisë nuk u gjet.' using errcode = 'P0002';
  end if;

  insert into public.student_profiles
    (user_id, email, full_name, branch, study_year, approved, approval_updated_at)
  values
    (v_user_id, v_email, v_name, v_branch, v_year, true, now())
  on conflict (user_id) do update
    set email = excluded.email,
        full_name = case
          when exists (
            select 1 from auth.users u
            where u.id = v_user_id
              and nullif(trim(u.raw_user_meta_data ->> 'full_name'), '') is not null
          ) then excluded.full_name
          else public.student_profiles.full_name
        end,
        branch = case
          when excluded.branch <> 'E papërcaktuar' then excluded.branch
          else public.student_profiles.branch
        end,
        study_year = case
          when exists (
            select 1 from auth.users u
            where u.id = v_user_id
              and coalesce(u.raw_user_meta_data ->> 'study_year', '') in ('1','2','3')
          ) then excluded.study_year
          else public.student_profiles.study_year
        end,
        approved = true,
        approval_updated_at = coalesce(public.student_profiles.approval_updated_at, now())
  returning * into v_profile;

  update public.student_registration_requests
     set status = 'approved', reviewed_at = coalesce(reviewed_at, now())
   where auth_user_id = v_user_id and status = 'pending';

  return v_profile;
end;
$function$;
