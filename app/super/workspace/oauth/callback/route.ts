import { NextResponse } from "next/server";
import { google } from "googleapis";

import { getCurrentAdmin } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getGoogleOAuthClient, saveWorkspaceOAuth } from "@/lib/workspace-settings";
import { WORKSPACE_OAUTH_STATE_COOKIE, getAppOrigin } from "@/lib/workspace-oauth";

export const runtime = "nodejs";

function redirectToWorkspace(request: Request, query: string) {
  const origin = process.env.APP_ORIGIN?.trim() || new URL(request.url).origin;
  return NextResponse.redirect(new URL(`/super/workspace?${query}`, origin));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const storedState = request.headers.get("cookie")
    ?.split(";")
    .map((item) => item.trim().split("="))
    .find(([name]) => name === WORKSPACE_OAUTH_STATE_COOKIE)?.[1];
  const responseWithError = (message: string) => {
    const response = redirectToWorkspace(request, `error=${encodeURIComponent(message)}`);
    response.cookies.set(WORKSPACE_OAUTH_STATE_COOKIE, "", { path: "/super/workspace/oauth", maxAge: 0 });
    return response;
  };

  if (!state || !storedState || state !== storedState) return responseWithError("Google 인증 요청을 다시 시작해주세요.");
  if (url.searchParams.get("error")) return responseWithError("Google 계정 연결을 완료하지 못했습니다.");
  const code = url.searchParams.get("code");
  if (!code) return responseWithError("Google 인증 코드를 확인하지 못했습니다.");

  const user = await getCurrentAdmin();
  if (!user || !(await isSuperAdmin(user.id))) return responseWithError("슈퍼 관리자 로그인 후 다시 시도해주세요.");

  try {
    const origin = getAppOrigin();
    const client = getGoogleOAuthClient(`${origin}/super/workspace/oauth/callback`);
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token || !tokens.access_token) return responseWithError("Google 재인증 토큰을 받지 못했습니다. 다시 연결해주세요.");
    client.setCredentials(tokens);
    const profile = await google.oauth2({ version: "v2", auth: client }).userinfo.get();
    const email = profile.data.email;
    if (!email) return responseWithError("연결한 Google 계정 이메일을 확인하지 못했습니다.");
    await saveWorkspaceOAuth({ refreshToken: tokens.refresh_token, accountEmail: email, updatedBy: user.id });
    const response = redirectToWorkspace(request, "success=connected");
    response.cookies.set(WORKSPACE_OAUTH_STATE_COOKIE, "", { path: "/super/workspace/oauth", maxAge: 0 });
    return response;
  } catch {
    return responseWithError("Google Workspace 연결을 저장하지 못했습니다. 연결 계정과 환경설정을 확인해주세요.");
  }
}
