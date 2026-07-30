import "server-only";

export const WORKSPACE_OAUTH_STATE_COOKIE = "super_workspace_oauth_state";

export function getAppOrigin() {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.origin;
    } catch {
      // 로컬 기본 주소를 사용한다.
    }
  }
  return "http://localhost:3000";
}
