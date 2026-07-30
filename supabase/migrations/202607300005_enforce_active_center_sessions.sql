-- 중지·자격증명 변경 뒤 기존 JWT로 응답 API를 직접 읽는 경로를 차단한다.
alter table public.centers
  add column if not exists credentials_invalid_before timestamptz;

drop policy if exists "관리자는 자신의 센터 응답만 조회할 수 있음" on public.survey_responses;
create policy "관리자는 활성 상태의 자신의 센터 응답만 조회할 수 있음"
on public.survey_responses for select to authenticated
using (
  exists (
    select 1
    from public.centers
    where centers.id = survey_responses.center_id
      and centers.owner_id = (select auth.uid())
      and centers.account_status = 'active'
      and (
        centers.credentials_invalid_before is null
        or coalesce((auth.jwt() ->> 'iat')::bigint, 0)
          >= extract(epoch from centers.credentials_invalid_before)::bigint
      )
  )
);
