import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * 요청마다 새로 생성하는 서버용 Supabase 클라이언트.
 * Server Action에서는 세션 쿠키를 갱신할 수 있고, Server Component에서는
 * proxy.ts가 토큰 갱신을 담당한다.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component 렌더링 중에는 쿠키를 쓸 수 없다.
          // 세션 갱신은 proxy.ts의 응답 쿠키 처리로 보완한다.
        }
      },
    },
  });
}
