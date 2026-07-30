import http from "node:http";

import { google } from "googleapis";

const REDIRECT_URI = "http://localhost:3001/oauth2callback";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const USERINFO_EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email";

const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error(
    "GOOGLE_OAUTH_CLIENT_ID와 GOOGLE_OAUTH_CLIENT_SECRET을 .env.local에 먼저 설정하세요.",
  );
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
const authorizationUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["openid", USERINFO_EMAIL_SCOPE, DRIVE_SCOPE, GMAIL_SEND_SCOPE],
});

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", REDIRECT_URI);
  if (url.pathname !== "/oauth2callback") {
    response.writeHead(404).end();
    return;
  }

  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  if (error || !code) {
    response
      .writeHead(400, { "content-type": "text/html; charset=utf-8" })
      .end("<h1>Google 인증에 실패했습니다.</h1><p>터미널 메시지를 확인하세요.</p>");
    console.error(`Google OAuth 인증 실패: ${error ?? "인증 코드가 없습니다."}`);
    server.close();
    return;
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.refresh_token) {
      throw new Error("리프레시 토큰을 받지 못했습니다.");
    }

    response
      .writeHead(200, { "content-type": "text/html; charset=utf-8" })
      .end("<h1>인증이 완료되었습니다.</h1><p>이 창을 닫고 터미널의 리프레시 토큰을 안전하게 복사하세요.</p>");
    console.log("\nGOOGLE_OAUTH_REFRESH_TOKEN=");
    console.log(tokens.refresh_token);
    console.log("\n이 값을 .env.local과 배포 환경변수에만 저장하세요.\n");
  } catch (tokenError) {
    response
      .writeHead(500, { "content-type": "text/html; charset=utf-8" })
      .end("<h1>토큰 교환에 실패했습니다.</h1><p>터미널 메시지를 확인하세요.</p>");
    console.error("Google OAuth 토큰 교환 실패", tokenError);
  } finally {
    server.close();
  }
});

server.listen(3001, () => {
  console.log("다음 URL을 브라우저에서 여세요. @with-slv.com Workspace 계정으로 로그인하세요.\n");
  console.log(authorizationUrl);
  console.log("\n인증 완료를 기다리는 중입니다: http://localhost:3001/oauth2callback");
});
