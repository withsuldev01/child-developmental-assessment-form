-- 아동 발달 초기상담 서비스의 현재 기준 초기 스키마.
-- 새 Supabase 프로젝트에서는 이 파일과 이후 마이그레이션을 시간순으로 실행한다.
-- 기존 프로젝트에 직접 실행해도 안전하도록 가능한 범위에서 멱등적으로 작성했다.

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete restrict,
  name text not null,
  phone text not null,
  admin_email text not null,
  public_form_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  public_form_status text not null default 'active'
    check (public_form_status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers (id) on delete restrict,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  form_version text not null default 'v1',
  started_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists survey_responses_center_submitted_at_idx
  on public.survey_responses (center_id, submitted_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_centers_updated_at on public.centers;
create trigger set_centers_updated_at
before update on public.centers
for each row
execute function public.set_updated_at();

create or replace function public.handle_new_admin_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.centers (owner_id, admin_email, name, phone)
  values (
    new.id,
    new.email,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'center_name'), ''), '센터 이름 미설정'),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'center_phone'), ''), '연락처 미설정')
  );
  return new;
end;
$$;

revoke all on function public.handle_new_admin_user() from public;

drop trigger if exists on_auth_user_created_create_center on auth.users;
create trigger on_auth_user_created_create_center
after insert on auth.users
for each row
execute function public.handle_new_admin_user();

revoke all on table public.centers from anon, authenticated;
revoke all on table public.survey_responses from anon, authenticated;
grant select, insert (owner_id, admin_email, name, phone) on table public.centers to authenticated;
grant update (name, phone, public_form_token, public_form_status) on table public.centers to authenticated;
grant select on table public.survey_responses to authenticated;

alter table public.centers enable row level security;
alter table public.survey_responses enable row level security;

drop policy if exists "관리자는 자신의 센터를 조회할 수 있음" on public.centers;
create policy "관리자는 자신의 센터를 조회할 수 있음"
on public.centers for select to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "관리자는 자신의 센터를 수정할 수 있음" on public.centers;
create policy "관리자는 자신의 센터를 수정할 수 있음"
on public.centers for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

drop policy if exists "관리자는 자신의 센터를 복구할 수 있음" on public.centers;
create policy "관리자는 자신의 센터를 복구할 수 있음"
on public.centers for insert to authenticated
with check ((select auth.uid()) = owner_id);

drop policy if exists "관리자는 자신의 센터 응답만 조회할 수 있음" on public.survey_responses;
create policy "관리자는 자신의 센터 응답만 조회할 수 있음"
on public.survey_responses for select to authenticated
using (
  exists (
    select 1
    from public.centers
    where centers.id = survey_responses.center_id
      and centers.owner_id = (select auth.uid())
  )
);
