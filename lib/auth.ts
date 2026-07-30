import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/** 서버 페이지·액션에서 현재 세션을 검증하는 단일 진입점. */
export const getCurrentAdmin = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return user;
});

export async function requireAdmin() {
  const user = await getCurrentAdmin();
  if (!user) redirect("/admin/login");
  return user;
}

/** 일시중지되지 않은 센터 관리자만 센터 데이터에 접근할 수 있다. */
export async function requireActiveCenterAdmin() {
  const user = await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("centers")
    .select("account_status")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error) throw new Error("센터 계정 상태를 확인하지 못했습니다.");
  if (data?.account_status === "suspended") {
    redirect("/admin/login?error=suspended");
  }
  return user;
}
