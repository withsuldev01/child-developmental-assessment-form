"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendCenterNotificationTestEmail } from "@/lib/google-drive";
import { requireActiveCenterAdmin } from "@/lib/auth";

export type AuthActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

function value(formData: FormData, name: string) {
  const field = formData.get(name);
  return typeof field === "string" ? field : "";
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password: string) {
  if (password.length < 10) return "비밀번호는 10자 이상 입력해주세요.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "비밀번호에 영문과 숫자를 모두 포함해주세요.";
  }
  return undefined;
}

export async function signUp(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const centerName = value(formData, "centerName").trim();
  const centerPhone = value(formData, "centerPhone").trim();
  const email = value(formData, "email").trim().toLowerCase();
  const password = value(formData, "password");
  const passwordConfirm = value(formData, "passwordConfirm");
  const fieldErrors: Record<string, string> = {};

  if (centerName.length < 2 || centerName.length > 80) {
    fieldErrors.centerName = "센터 이름은 2~80자로 입력해주세요.";
  }
  if (!/^[0-9+()\-\s]{9,20}$/.test(centerPhone)) {
    fieldErrors.centerPhone = "센터 연락처를 정확히 입력해주세요.";
  }
  if (!validEmail(email)) fieldErrors.email = "이메일 형식을 확인해주세요.";
  const passwordError = validatePassword(password);
  if (passwordError) fieldErrors.password = passwordError;
  if (password !== passwordConfirm) {
    fieldErrors.passwordConfirm = "비밀번호가 서로 일치하지 않습니다.";
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        center_name: centerName,
        center_phone: centerPhone,
      },
    },
  });

  if (error) {
    // 이메일과 센터 정보는 로그에 남기지 않는다. 운영자가 원인을 추적할 수 있는
    // Supabase 오류 코드만 남긴다.
    console.error("[auth] sign-up failed", {
      code: error.code,
      status: error.status,
    });

    if (
      error.code === "user_already_exists" ||
      error.code === "email_exists" ||
      error.message.toLowerCase().includes("already registered")
    ) {
      return {
        error: "이미 가입된 이메일입니다. 로그인 화면에서 로그인해주세요.",
      };
    }

    return {
      error:
        "회원가입을 완료하지 못했어요. 잠시 뒤 다시 시도해주세요. 계속되면 관리자에게 오류 코드를 전달해주세요.",
    };
  }

  // 현재 MVP는 이메일 인증을 사용하지 않는다. 이 값이 없으면 Supabase의
  // Confirm Email 설정이 켜져 있는 상태이므로 로그인 세션을 만들 수 없다.
  if (!data.session) {
    return {
      error:
        "회원가입 후 바로 로그인할 수 없어요. Supabase에서 Confirm Email 설정이 꺼져 있는지 확인해주세요.",
    };
  }

  redirect("/admin/dashboard");
}

export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = value(formData, "email").trim().toLowerCase();
  const password = value(formData, "password");
  const fieldErrors: Record<string, string> = {};

  if (!validEmail(email)) fieldErrors.email = "이메일 형식을 확인해주세요.";
  if (!password) fieldErrors.password = "비밀번호를 입력해주세요.";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: center } = user
    ? await supabase.from("centers").select("account_status").eq("owner_id", user.id).maybeSingle()
    : { data: null };
  if (center?.account_status === "suspended") {
    await supabase.auth.signOut();
    return { error: "이 센터 계정은 현재 이용이 중지되어 있습니다. 서비스 운영자에게 문의해주세요." };
  }

  redirect("/admin/dashboard");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function regeneratePublicFormLink(): Promise<AuthActionState> {
  const user = await requireActiveCenterAdmin();
  const supabase = await createSupabaseServerClient();

  const token = crypto.randomUUID().replaceAll("-", "");
  const { error } = await supabase
    .from("centers")
    .update({ public_form_token: token, public_form_status: "active" })
    .eq("owner_id", user.id);

  if (error) {
    console.error("[admin] form link regeneration failed", { code: error.code });
    return { error: "설문 링크를 재발급하지 못했어요. 잠시 뒤 다시 시도해주세요." };
  }

  revalidatePath("/admin/dashboard");
  return { success: "새 설문 링크를 만들었어요. 이전 링크는 바로 사용할 수 없게 됩니다." };
}

/** 로그인한 센터 관리자에게만 테스트 이메일을 발송한다. */
export async function sendTestNotificationEmail(
  _previousState: AuthActionState,
  _formData: FormData,
): Promise<AuthActionState> {
  void _previousState;
  void _formData;
  const user = await requireActiveCenterAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: center, error } = await supabase
    .from("centers")
    .select("admin_email")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error || !center?.admin_email) {
    console.error("[admin] test email recipient lookup failed", { code: error?.code });
    return { error: "관리자 이메일 정보를 찾지 못했어요." };
  }

  try {
    await sendCenterNotificationTestEmail({
      recipient: center.admin_email,
      dashboardUrl: `${getAppOrigin()}/admin/dashboard`,
    });
    console.info("[admin] notification test email sent", { provider: "gmail-api" });
    return { success: "테스트 이메일을 발송했어요. 받은편지함과 스팸함을 확인해주세요." };
  } catch (caught) {
    const details = caught as { code?: unknown; response?: { status?: unknown; data?: { error?: unknown } } };
    console.error("[admin] notification test email failed", {
      provider: "gmail-api",
      errorCode: typeof details.code === "string" ? details.code : undefined,
      httpStatus: typeof details.response?.status === "number" ? details.response.status : undefined,
      googleError: typeof details.response?.data?.error === "string" ? details.response.data.error : undefined,
    });
    return {
      error: "테스트 이메일을 보내지 못했어요. 개발 서버 로그의 [admin] notification test email failed 항목을 확인해주세요.",
    };
  }
}

function getAppOrigin() {
  const configuredOrigin = process.env.APP_ORIGIN?.trim();
  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // 개발 환경 기본 주소를 사용한다.
    }
  }
  return "http://localhost:3000";
}

export async function changePassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const currentPassword = value(formData, "currentPassword");
  const password = value(formData, "password");
  const passwordConfirm = value(formData, "passwordConfirm");
  const fieldErrors: Record<string, string> = {};

  if (!currentPassword) fieldErrors.currentPassword = "현재 비밀번호를 입력해주세요.";
  const passwordError = validatePassword(password);
  if (passwordError) fieldErrors.password = passwordError;
  if (password !== passwordConfirm) {
    fieldErrors.passwordConfirm = "비밀번호가 서로 일치하지 않습니다.";
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  await requireActiveCenterAdmin();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인 시간이 만료됐어요. 다시 로그인해주세요." };

  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword,
    password,
  });

  if (error) {
    return { error: "현재 비밀번호를 확인한 뒤 다시 시도해주세요." };
  }

  return { success: "비밀번호를 변경했어요." };
}

/**
 * 테스트 데이터 삭제 등으로 Auth 계정과 centers 행이 분리된 경우의 복구 경로.
 * owner_id는 현재 인증된 사용자 ID로만 저장되며, DB의 INSERT RLS 정책도 이를 강제한다.
 */
export async function restoreCenter(
  _previousState: AuthActionState,
  _formData: FormData,
): Promise<AuthActionState> {
  void _previousState;
  void _formData;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: "로그인 정보를 확인할 수 없어요. 다시 로그인해주세요." };
  }

  const metadata = user.user_metadata;
  const centerName =
    typeof metadata.center_name === "string" && metadata.center_name.trim()
      ? metadata.center_name.trim().slice(0, 80)
      : "센터 이름 미설정";
  const centerPhone =
    typeof metadata.center_phone === "string" && metadata.center_phone.trim()
      ? metadata.center_phone.trim().slice(0, 20)
      : "연락처 미설정";

  const { error } = await supabase.from("centers").insert({
    owner_id: user.id,
    admin_email: user.email,
    name: centerName,
    phone: centerPhone,
  });

  if (error) {
    if (error.code === "23505") redirect("/admin/dashboard");

    console.error("[auth] center recovery failed", {
      code: error.code,
    });
    return {
      error:
        "센터 정보를 복구하지 못했어요. 잠시 뒤 다시 시도해주세요.",
    };
  }

  redirect("/admin/dashboard");
}
