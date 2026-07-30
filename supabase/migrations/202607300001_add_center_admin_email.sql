-- 관리자 이메일은 Supabase Auth(auth.users)가 원본이다.
-- 대시보드에서 센터 정보와 함께 조회할 수 있도록 public.centers에 읽기 전용 사본을 둔다.

alter table public.centers
  add column if not exists admin_email text;

update public.centers as center
set admin_email = auth_user.email
from auth.users as auth_user
where center.owner_id = auth_user.id
  and center.admin_email is null;

alter table public.centers
  alter column admin_email set not null;

-- 신규 회원가입 시 센터 레코드에 관리자 이메일도 함께 기록한다.
create or replace function public.handle_new_admin_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.centers (
    owner_id,
    admin_email,
    name,
    phone
  )
  values (
    new.id,
    new.email,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'center_name'), ''),
      '센터 이름 미설정'
    ),
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'center_phone'), ''),
      '연락처 미설정'
    )
  );

  return new;
end;
$$;

-- 향후 Auth 이메일을 변경하더라도 centers의 사본이 함께 갱신되도록 유지한다.
create or replace function public.sync_center_admin_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.centers
    set admin_email = new.email
    where owner_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_center_admin_email() from public;

drop trigger if exists on_auth_user_updated_sync_center_email on auth.users;
create trigger on_auth_user_updated_sync_center_email
after update of email on auth.users
for each row
execute function public.sync_center_admin_email();

-- 관리자는 자신의 이메일 사본을 직접 변경하지 못한다. 이메일의 원본은 auth.users다.
revoke update on table public.centers from authenticated;
grant update (name, phone, public_form_token, public_form_status)
  on table public.centers to authenticated;
