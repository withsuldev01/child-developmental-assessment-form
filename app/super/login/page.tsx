import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { SuperLoginForm } from "@/components/super/super-login-form";

export const dynamic = "force-dynamic";

export default async function SuperLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-50 px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-xl shadow-stone-900/5 sm:p-8">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><ShieldCheck className="size-6" /></span>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-zinc-900">슈퍼 관리자 로그인</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">가입 센터와 전체 설문 응답, 공용 저장 위치를 관리합니다.</p>
        <div className="mt-7"><SuperLoginForm unauthorized={error === "unauthorized"} /></div>
        <p className="mt-5 text-center text-xs text-zinc-400">
          <Link href="/admin/login" className="transition-colors hover:text-zinc-600 hover:underline">
            센터 관리자 로그인으로 돌아가기
          </Link>
        </p>
      </div>
    </main>
  );
}
