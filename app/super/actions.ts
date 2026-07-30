"use server";

import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAdmin } from "@/lib/auth";
import { isSuperAdmin, requireSuperAdmin } from "@/lib/super-admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import {
  WorkspaceConfigurationError,
  getGoogleOAuthClient,
  parseGoogleDriveFolderId,
  parseGoogleSpreadsheetId,
  saveWorkspaceDestinations,
} from "@/lib/workspace-settings";
import { WORKSPACE_OAUTH_STATE_COOKIE, getAppOrigin } from "@/lib/workspace-oauth";

export type SuperActionState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

function value(formData: FormData, name: string) {
  const raw = formData.get(name);
  return typeof raw === "string" ? raw : "";
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password: string) {
  return password.length >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export async function signInSuper(
  _previous: SuperActionState,
  formData: FormData,
): Promise<SuperActionState> {
  const email = value(formData, "email").trim().toLowerCase();
  const password = value(formData, "password");
  if (!validEmail(email) || !password) return { error: "이메일과 비밀번호를 확인해주세요." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };

  const user = await getCurrentAdmin();
  if (!user || !(await isSuperAdmin(user.id))) {
    await supabase.auth.signOut();
    return { error: "슈퍼 관리자 권한이 없는 계정입니다." };
  }
  redirect("/super/dashboard");
}

export async function signOutSuper() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/super/login");
}

export async function updateCenterBySuperAdmin(
  _previous: SuperActionState,
  formData: FormData,
): Promise<SuperActionState> {
  await requireSuperAdmin();
  const centerId = value(formData, "centerId");
  const name = value(formData, "name").trim();
  const phone = value(formData, "phone").trim();
  const email = value(formData, "email").trim().toLowerCase();
  const accountStatus = value(formData, "accountStatus") === "suspended" ? "suspended" : "active";
  const password = value(formData, "password");
  const passwordConfirm = value(formData, "passwordConfirm");
  const fieldErrors: Record<string, string> = {};
  if (!/^[0-9a-f-]{36}$/i.test(centerId)) fieldErrors.centerId = "센터 정보를 확인해주세요.";
  if (name.length < 2 || name.length > 80) fieldErrors.name = "센터 이름은 2~80자로 입력해주세요.";
  if (!/^[0-9+()\-\s]{9,20}$/.test(phone)) fieldErrors.phone = "센터 연락처를 정확히 입력해주세요.";
  if (!validEmail(email)) fieldErrors.email = "이메일 형식을 확인해주세요.";
  if (password && !validPassword(password)) fieldErrors.password = "새 비밀번호는 영문과 숫자를 포함해 10자 이상이어야 합니다.";
  if (password !== passwordConfirm) fieldErrors.passwordConfirm = "새 비밀번호가 서로 일치하지 않습니다.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const service = createSupabaseServiceClient();
  const { data: center, error: lookupError } = await service
    .from("centers")
    .select("id, owner_id, admin_email")
    .eq("id", centerId)
    .maybeSingle();
  if (lookupError || !center) return { error: "센터 정보를 찾지 못했습니다." };

  if (center.admin_email !== email) {
    const { error } = await service.auth.admin.updateUserById(center.owner_id, {
      email,
      email_confirm: true,
    });
    if (error) return { error: "관리자 이메일을 변경하지 못했습니다. 이미 사용 중인 이메일인지 확인해주세요." };
  }
  if (password) {
    const { error } = await service.auth.admin.updateUserById(center.owner_id, { password });
    if (error) return { error: "새 비밀번호를 저장하지 못했습니다." };
  }
  const { error } = await service
    .from("centers")
    .update({
      name,
      phone,
      account_status: accountStatus,
      // 중지·이메일·비밀번호 변경 뒤에는 기존 JWT가 RLS를 통과하지 못하게 한다.
      ...(password || center.admin_email !== email || accountStatus === "suspended"
        ? { credentials_invalid_before: new Date().toISOString() }
        : {}),
    })
    .eq("id", center.id);
  if (error) return { error: "센터 정보를 저장하지 못했습니다." };

  revalidatePath("/super/dashboard");
  revalidatePath(`/super/centers/${center.id}`);
  return { success: password ? "센터 정보와 새 비밀번호를 저장했어요. 새 비밀번호를 센터에 안전하게 전달해주세요." : "센터 정보를 저장했어요." };
}

export async function saveWorkspaceDestinationsAction(
  _previous: SuperActionState,
  formData: FormData,
): Promise<SuperActionState> {
  const user = await requireSuperAdmin();
  try {
    await saveWorkspaceDestinations({
      driveFolderId: parseGoogleDriveFolderId(value(formData, "driveFolder")),
      spreadsheetId: parseGoogleSpreadsheetId(value(formData, "spreadsheet")),
      updatedBy: user.id,
    });
    revalidatePath("/super/workspace");
    return { success: "Google Drive 폴더와 Google Sheets 접수대장을 연결했어요." };
  } catch (error) {
    return { error: error instanceof WorkspaceConfigurationError ? error.message : "저장 위치를 확인하지 못했습니다." };
  }
}

export async function beginWorkspaceOAuth() {
  await requireSuperAdmin();
  const origin = getAppOrigin();
  const state = randomUUID();
  const store = await cookies();
  store.set(WORKSPACE_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    maxAge: 10 * 60,
    path: "/super/workspace/oauth",
  });
  const client = getGoogleOAuthClient(`${origin}/super/workspace/oauth/callback`);
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent select_account",
    state,
    scope: ["openid", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/drive", "https://www.googleapis.com/auth/gmail.send"],
  });
  redirect(url);
}
