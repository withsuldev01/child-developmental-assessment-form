import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * 공개 설문 토큰 검증·제출에만 쓰는 서버 전용 클라이언트.
 * 서비스 키는 절대로 클라이언트 번들 또는 응답에 포함하지 않는다.
 */
export function createSupabaseServiceClient() {
  const { url } = getSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY 환경 변수가 설정되지 않았습니다.");
  }

  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
