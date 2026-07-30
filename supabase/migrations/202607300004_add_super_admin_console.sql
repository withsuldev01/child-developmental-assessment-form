-- 슈퍼 관리자 콘솔과 공용 Google Workspace 설정.
-- 슈퍼 관리자는 Supabase Auth에서 먼저 생성한 뒤 이 테이블에 등록한다.

create table if not exists public.super_admins (
  user_id uuid primary key references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_settings (
  id boolean primary key default true check (id),
  google_drive_folder_id text,
  google_sheets_spreadsheet_id text,
  oauth_refresh_token_ciphertext text,
  oauth_account_email text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.centers
  add column if not exists account_status text not null default 'active'
  check (account_status in ('active', 'suspended'));

alter table public.survey_responses
  add column if not exists report_file_id text,
  add column if not exists report_file_name text;

create index if not exists survey_responses_report_file_name_idx
  on public.survey_responses (report_file_name);

drop trigger if exists set_workspace_settings_updated_at on public.workspace_settings;
create trigger set_workspace_settings_updated_at
before update on public.workspace_settings
for each row
execute function public.set_updated_at();

revoke all on table public.super_admins from anon, authenticated;
revoke all on table public.workspace_settings from anon, authenticated;

-- Auth 관리 화면에서 사전 생성한 슈퍼 관리자 계정을 등록한다.
-- 일반 가입 트리거가 만든 기본 센터 행은 응답이 없는 경우에만 함께 정리한다.
create or replace function public.register_super_admin(user_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_user_id uuid;
begin
  select id into admin_user_id
  from auth.users
  where lower(email) = lower(btrim(user_email));

  if admin_user_id is null then
    raise exception '등록할 Auth 사용자를 찾을 수 없습니다.';
  end if;

  insert into public.super_admins (user_id)
  values (admin_user_id)
  on conflict (user_id) do nothing;

  delete from public.centers as center
  where center.owner_id = admin_user_id
    and center.name = '센터 이름 미설정'
    and not exists (
      select 1 from public.survey_responses response where response.center_id = center.id
    );
end;
$$;

revoke all on function public.register_super_admin(text) from public;

-- 초기 슈퍼 관리자 등록 예시 (실제 이메일로 한 번만 실행):
-- select public.register_super_admin('super-admin@with-slv.com');
