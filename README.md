This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Google Drive 결과지 자동 저장

작성 완료 시 결과지 PNG가 회사 Google Workspace Drive의 지정 폴더에 자동 저장되고, 접수 기본정보와 결과지 링크가 Google Sheets 접수대장에 기록됩니다.
이미지 생성·업로드에 실패하면 입력값은 지워지지 않으며 완료 화면에서 다시 저장할 수 있습니다.

설정은 [Google Workspace Drive 설정 안내](docs/GOOGLE_DRIVE_SETUP.md)를 순서대로 따릅니다.

### Workspace 관리자 준비

1. 결과지를 보관할 공유 드라이브 폴더를 만들고 폴더 ID를 확인합니다.
2. Google Cloud 프로젝트에서 **Google Drive API**와 **Google Sheets API**를 활성화합니다.
3. 내부용 OAuth 앱을 만들고 전용 Workspace 계정으로 리프레시 토큰을 한 번 발급합니다.
4. Workspace 전용 자동화 계정(예: `assessment-bot@회사도메인`)에 대상 폴더 업로드 권한을 부여합니다.

### 앱 환경변수

`.env.example`을 참고해 로컬의 `.env.local`과 배포 환경에 다음 값을 설정합니다. 실제 인증 정보는 저장소에 커밋하지 않습니다.

```text
GOOGLE_OAUTH_CLIENT_ID
GOOGLE_OAUTH_CLIENT_SECRET
GOOGLE_OAUTH_REFRESH_TOKEN
GOOGLE_DRIVE_FOLDER_ID
GOOGLE_SHEETS_SPREADSHEET_ID
NOTIFICATION_EMAIL
```

서버는 전용 자동화 계정으로만 Drive에 접근하며, 공용 태블릿 브라우저에는 Google 로그인이나 인증 정보가 남지 않습니다. 서비스 계정 JSON 키는 사용하지 않습니다.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
