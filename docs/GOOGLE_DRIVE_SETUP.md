# Google Workspace 결과지·접수대장 자동 저장 설정

이 문서는 결과지 PNG를 회사 Google Workspace Drive에 저장하고, 기본 접수 정보와 결과지 링크를 Google Sheets에 기록한 뒤 관리자에게 알림 이메일을 보내기 위한 설정 안내다.

서비스 계정 JSON 키는 사용하지 않는다. 조직 정책 `iam.disableServiceAccountKeyCreation`을 유지한 채, 결과 보관 전용 Workspace 계정의 **OAuth 리프레시 토큰**으로 인증한다.

## 준비물

- Google Workspace 관리자 권한
- Google Cloud 프로젝트 생성 권한
- 결과 보관 전용 Workspace 사용자 계정
  - 예: `pr.seungwoo@with-slv.com` 또는 다른 `@with-slv.com` 계정
  - 이 계정은 결과 보관 공유 드라이브와 접수대장 외의 자료에 접근시키지 않는다.
- 배포 서비스의 환경변수 설정 권한

## 1. 결과 보관 위치와 접수대장 준비

1. 회사 계정으로 [Google Drive](https://drive.google.com)에 로그인한다.
2. **공유 드라이브**에서 `초기상담 결과` 공유 드라이브를 만든다.
3. 안에 `결과지` 폴더를 만든다.
4. 같은 공유 드라이브 안에 Google Sheets 파일 `초기상담 접수대장`을 만든다.
5. `assessment-bot@회사도메인`에 해당 공유 드라이브의 **콘텐츠 관리자** 권한을 부여한다.
6. 공유 드라이브 설정에서 외부 사용자 공유와 링크 공개를 끈다.
7. 결과지 폴더와 접수대장 파일의 URL에서 각각 ID를 복사한다. 시트 파일명과 하단 탭 이름은 자유롭게 정해도 되며, 앱은 첫 번째 탭에 자동 기록한다.

```text
https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz
                                         └──────────────────────────┘
                                           GOOGLE_DRIVE_FOLDER_ID

https://docs.google.com/spreadsheets/d/1ZyXwVuTsRqPoNmLkJiHgFeDcBa/edit
                                       └──────────────────────────┘
                                       GOOGLE_SHEETS_SPREADSHEET_ID
```

첫 기록 때 앱이 아래 헤더와 접수 행을 자동으로 추가한다. 접수번호는 `1, 2, 3…` 순서의 숫자이며, 중복 방지용 제출 ID 열은 자동으로 숨긴다. 결과지 파일명은 한국 시간 기준 `YYYY-MM-DD_HH-mm-ss_아동이름_초기 상담 체크리스트.png` 형식이다.

```text
접수번호 | 작성 완료 시각 | 아동 이름 | 보호자 이름 | 보호자 연락처 | 결과지 링크
```

공유 드라이브의 파일은 개인이 아닌 조직 소유로 남는다. 자세한 권한 정책은 [공유 드라이브 도움말](https://support.google.com/a/users/answer/7212025)을 참고한다.

## 2. Google Cloud 프로젝트와 API 준비

1. [Google Cloud Console](https://console.cloud.google.com/)에서 `초기상담 결과 저장` 프로젝트를 새로 만들거나, 회사의 기존 전용 프로젝트를 선택한다.
2. **API 및 서비스 → 라이브러리**로 이동한다.
3. `Google Drive API`를 검색해 **사용**으로 전환한다.
4. `Google Sheets API`를 검색해 **사용**으로 전환한다.
5. `Gmail API`를 검색해 **사용**으로 전환한다.

## 3. OAuth 앱 만들기

1. Cloud Console의 **Google Auth Platform**으로 이동한다.
2. **Branding**에서 앱 이름과 지원 이메일을 입력한다.
3. **Audience**에서 사용자 유형을 **Internal(내부)**로 선택한다. 회사 Workspace 계정만 인증할 수 있게 된다.
4. **Data Access**에서 아래 두 범위를 추가한다.

```text
https://www.googleapis.com/auth/drive
https://www.googleapis.com/auth/gmail.send
```

기존에 Drive 저장용 리프레시 토큰을 발급했다면, Gmail 발송 권한은 자동으로 추가되지 않는다. 아래 4단계로 새 토큰을 발급해 기존 값을 교체한다.
5. **Clients → Create client**를 누른다.
6. 애플리케이션 유형은 **Web application**을 선택하고, 이름은 `초기상담 결과 업로더`로 입력한다.
7. Authorized redirect URI에 아래 주소를 정확히 추가한다.

```text
http://localhost:3001/oauth2callback
```

8. 생성 후 표시되는 **Client ID**와 **Client secret**을 안전한 곳에 복사한다.

Sheets API의 행 추가는 현재 허용한 Drive OAuth 범위로 처리된다. Google Sheets API의 `values.append`는 Drive OAuth 범위를 인증 수단으로 지원한다. [Google Sheets append 권한 안내](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append)

## 4. 로컬에서 리프레시 토큰 발급

이 작업은 한 번만 한다. 반드시 브라우저에서 `assessment-bot@회사도메인`으로 로그인해 진행한다.

1. 프로젝트 루트에서 환경변수 파일을 만든다.

```bash
cp .env.example .env.local
```

2. `.env.local`에 아래 값을 먼저 채운다.

```dotenv
GOOGLE_OAUTH_CLIENT_ID="3단계의 Client ID"
GOOGLE_OAUTH_CLIENT_SECRET="3단계의 Client secret"
GOOGLE_OAUTH_REFRESH_TOKEN=""
# 슈퍼 관리자 화면에서 Google 계정을 재연결할 때 필요
WORKSPACE_TOKEN_ENCRYPTION_KEY="32바이트 base64 값"
GOOGLE_DRIVE_FOLDER_ID="1단계에서 복사한 결과지 폴더 ID"
GOOGLE_SHEETS_SPREADSHEET_ID="1단계에서 복사한 접수대장 ID"
NOTIFICATION_EMAIL="알림을 받을 관리자 이메일 주소 1개"
```

3. 리프레시 토큰 발급 도구를 실행한다.

```bash
pnpm google:authorize
```

4. 터미널에 출력된 Google 로그인 URL을 브라우저에서 연다.
5. `assessment-bot@회사도메인` 계정으로 로그인해 Drive 및 Gmail 발송 접근을 허용한다.
6. 인증 완료 페이지가 열리면 터미널에 `GOOGLE_OAUTH_REFRESH_TOKEN` 값이 출력된다.
7. 그 값을 `.env.local`의 `GOOGLE_OAUTH_REFRESH_TOKEN`에 붙여 넣는다.

OAuth 리프레시 토큰은 서버가 사람이 없는 상황에서도 새 액세스 토큰을 받아 Drive와 Sheets에 기록하게 해준다. Google의 [서버 OAuth 가이드](https://developers.google.com/identity/protocols/oauth2/web-server)에서 `offline` 액세스와 리프레시 토큰 동작을 확인할 수 있다.

## 5. 배포 환경변수 입력

운영 배포 서비스의 **Production** 환경변수에 `.env.local`과 같은 여섯 값을 입력한다.

```dotenv
GOOGLE_OAUTH_CLIENT_ID="..."
GOOGLE_OAUTH_CLIENT_SECRET="..."
GOOGLE_OAUTH_REFRESH_TOKEN="..."
WORKSPACE_TOKEN_ENCRYPTION_KEY="..."
GOOGLE_DRIVE_FOLDER_ID="..."
GOOGLE_SHEETS_SPREADSHEET_ID="..."
NOTIFICATION_EMAIL="admin@company.com"
```

테스트 배포를 운영과 분리할 때만 Preview 환경변수에 테스트용 Drive 폴더와 스프레드시트 ID를 사용한다.

다음 값은 Git·메신저·이메일에 올리지 않는다.

- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REFRESH_TOKEN`

## 6. 동작 확인

1. 환경변수를 넣은 뒤 개발 서버 또는 배포를 다시 시작한다.
2. 테스트용 가상 정보로 체크리스트를 끝까지 작성한다.
3. 완료 화면에서 `관리자에게 전송 중이에요…`가 `전송이 완료되었어요.`로 바뀌는지 확인한다.
4. 지정한 Drive 폴더에 `initial-consultation_날짜_UUID.png` 파일이 생겼는지 확인한다.
5. 접수대장 시트에 접수번호, 작성 시각, 기본 정보, 결과지 링크가 한 행 추가됐는지 확인한다.
6. `NOTIFICATION_EMAIL`로 접수번호, 아동 이름, 작성 시각, 결과지 링크가 담긴 알림 이메일이 도착하는지 확인한다.
7. 같은 결과에서 `다시 전송하기`를 눌러도 같은 접수번호 행과 알림 이메일이 중복되지 않는지 확인한다.

## 문제 해결

| 화면/로그 메시지 | 확인할 사항 |
| --- | --- |
| `센터 저장 기능이 아직 설정되지 않았습니다.` | 여섯 환경변수 이름과 값, 배포 후 재시작 여부 |
| `redirect_uri_mismatch` | OAuth 클라이언트의 redirect URI가 `http://localhost:3001/oauth2callback`과 완전히 같은지 |
| `access_denied` | `assessment-bot` 계정으로 로그인했는지, OAuth Audience가 Internal인지 |
| `404` 또는 `File not found` | Drive 폴더/스프레드시트 ID가 맞는지, `assessment-bot`이 공유 드라이브 콘텐츠 관리자 권한인지 |
| `gmail-send failed` | Gmail API 사용 설정, `gmail.send` 범위 추가 후 리프레시 토큰 재발급, `NOTIFICATION_EMAIL` 값 확인 |
| `관리자에게 전송하지 못했어요` | Drive와 Sheets API 사용 설정, 네트워크 연결, 이미지가 8MB 이하인지 |

리프레시 토큰이 노출됐다고 의심되면 `assessment-bot` 계정의 Google 보안 설정에서 앱 접근 권한을 삭제하고, 4단계를 다시 진행한 뒤 배포 환경변수를 교체한다.
