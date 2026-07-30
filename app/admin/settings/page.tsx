import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";

import { requireActiveCenterAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireActiveCenterAdmin();

  return (
    <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <Button asChild variant="ghost" className="-ml-3 rounded-lg">
          <Link href="/admin/dashboard"><ArrowLeft className="size-4" />대시보드</Link>
        </Button>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-zinc-900">계정 설정</h1>
        <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700"><KeyRound className="size-5" /></span>
            <div><h2 className="font-bold text-zinc-900">비밀번호 변경</h2><p className="mt-0.5 text-sm text-zinc-600">현재 비밀번호를 확인한 후 새 비밀번호로 바꿉니다.</p></div>
          </div>
          <Button asChild variant="outline" className="mt-5 rounded-xl"><Link href="/admin/settings/password">비밀번호 변경하기</Link></Button>
        </section>
      </div>
    </main>
  );
}
