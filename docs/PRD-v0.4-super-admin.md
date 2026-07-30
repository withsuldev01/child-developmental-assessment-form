# PRD — 슈퍼 관리자 운영 콘솔

| 항목 | 내용 |
| --- | --- |
| 문서 버전 | v0.4 |
| 상위 문서 | `docs/PRD-v0.3-accounts-dashboard.md` |
| 상태 | 구현 범위 확정 |

## 목적

서비스 운영자 1명이 가입 센터와 전체 설문 응답, 공용 Google Workspace 저장 위치를 관리한다. 슈퍼 관리자는 사전 생성한 계정만 사용할 수 있고 회원가입 화면은 제공하지 않는다.

## 권한

| 기능 | 슈퍼 관리자 |
| --- | --- |
| 센터 목록·센터명 검색 | 가능 |
| 센터명·연락처·관리자 이메일 수정 | 가능 |
| 센터 관리자 비밀번호 직접 변경 | 가능 |
| 센터 일시중지/재활성화 | 가능 |
| 전체 원문 응답·PDF·PNG 결과지 조회 | 가능 |
| 센터명 필터·아동 이름 검색 | 가능 |
| 공용 Drive 폴더·공용 Sheets 파일 지정 | 가능 |

센터 가입은 즉시 활성화된다. 일시중지한 센터는 로그인과 신규 설문 제출이 중지되며, 슈퍼 관리자는 기존 데이터를 계속 조회할 수 있다.

## Google Workspace

- 모든 센터는 하나의 공용 Google Drive 결과지 폴더와 하나의 Google Sheets 접수대장을 사용한다.
- 결과지는 PNG만 Drive에 저장한다.
- 알림 수신 이메일은 센터 관리자 로그인 이메일과 같다.
- 슈퍼 관리자는 Drive 폴더 URL/ID, Sheets URL/ID를 입력하고 저장 전 접근 권한을 확인한다.
- OAuth 클라이언트 ID·시크릿은 배포 환경변수로만 보관한다.
- 연결 계정의 리프레시 토큰은 `WORKSPACE_TOKEN_ENCRYPTION_KEY`로 암호화해 서버 DB에 보관한다.
- 연결 가능한 계정은 `@with-slv.com` 도메인으로 제한한다. 다른 Workspace 계정으로 재인증하면 이후 저장·메일 발송이 새 계정 권한을 사용한다.

## 운영 준비

1. Supabase Auth에서 슈퍼 관리자 계정을 생성한다.
2. `supabase/migrations/`의 마이그레이션을 시간순으로 모두 적용한다. 특히 `202607300004_add_super_admin_console.sql`과 `202607300005_enforce_active_center_sessions.sql`이 필요하다.
3. `select public.register_super_admin('슈퍼관리자 이메일');`로 해당 Auth 사용자를 등록한다. 기본 가입 트리거가 만든 빈 센터 행도 함께 정리된다.
4. 배포 환경에 `WORKSPACE_TOKEN_ENCRYPTION_KEY`를 설정한다.
5. Google Cloud OAuth 클라이언트 Authorized redirect URI에 `https://서비스도메인/super/workspace/oauth/callback`을 추가한다. 로컬 개발은 `http://localhost:3000/super/workspace/oauth/callback`을 추가한다.
6. `/super/login`에서 로그인 후 `/super/workspace`에서 Google 계정과 공용 저장 위치를 확인한다.

## 기존 데이터

기존 가입 센터는 마이그레이션 후 기본값 `active`로 유지한다. 과거 Drive/Sheets 파일과 데이터는 이동하거나 수정하지 않는다.
