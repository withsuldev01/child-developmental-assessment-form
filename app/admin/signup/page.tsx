import type { Metadata } from "next";

import { AuthShell } from "@/components/admin/auth-shell";
import { SignupForm } from "@/components/admin/signup-form";

export const metadata: Metadata = { title: "센터 관리자 가입" };

export default function SignupPage() {
  return (
    <AuthShell
      title="센터 관리자 가입"
      description="가입하면 센터 전용 설문 응답 대시보드를 이용할 수 있어요."
    >
      <SignupForm />
    </AuthShell>
  );
}
