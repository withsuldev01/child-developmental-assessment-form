-- 공개 설문 제출의 재시도는 같은 submission_id로 한 번만 저장한다.
alter table public.survey_responses
  add column if not exists submission_id uuid;

create unique index if not exists survey_responses_submission_id_key
  on public.survey_responses (submission_id)
  where submission_id is not null;
