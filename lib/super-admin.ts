import "server-only";

import { redirect } from "next/navigation";

import { getCurrentAdmin } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/** 현재 세션 사용자가 사전 등록된 슈퍼 관리자임을 서버에서 확인한다. */
export async function requireSuperAdmin() {
  const user = await getCurrentAdmin();
  if (!user) redirect("/super/login");

  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("super_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) redirect("/super/login?error=unauthorized");
  return user;
}

export async function isSuperAdmin(userId: string) {
  const service = createSupabaseServiceClient();
  const { data } = await service
    .from("super_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}
