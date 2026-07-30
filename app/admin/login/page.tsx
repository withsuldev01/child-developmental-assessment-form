import type { Metadata } from "next";

import { AuthShell } from "@/components/admin/auth-shell";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "센터 관리자 로그인" };

export default function LoginPage() {
  return (
    <AuthShell
      title="센터 관리자 로그인"
      description="센터의 설문 응답을 확인하려면 로그인해주세요."
    >
      <LoginForm />
    </AuthShell>
  );
}
