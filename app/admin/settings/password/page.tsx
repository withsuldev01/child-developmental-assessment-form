import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PasswordForm } from "@/components/admin/password-form";
import { Button } from "@/components/ui/button";
import { requireActiveCenterAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PasswordSettingsPage() {
  await requireActiveCenterAdmin();

  return (
    <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <Button asChild variant="ghost" className="-ml-3 rounded-lg"><Link href="/admin/settings"><ArrowLeft className="size-4" />계정 설정</Link></Button>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-zinc-900">비밀번호 변경</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">현재 비밀번호를 입력하면 이메일 인증 없이 변경할 수 있어요.</p>
        <PasswordForm />
      </div>
    </main>
  );
}
