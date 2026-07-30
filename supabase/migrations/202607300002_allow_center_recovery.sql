-- 이미 운영 중인 DB에도 센터 복구 경로에 필요한 최소 INSERT 권한을 부여한다.

grant insert (owner_id, admin_email, name, phone)
  on table public.centers to authenticated;

drop policy if exists "관리자는 자신의 센터를 복구할 수 있음" on public.centers;
create policy "관리자는 자신의 센터를 복구할 수 있음"
on public.centers for insert to authenticated
with check ((select auth.uid()) = owner_id);
