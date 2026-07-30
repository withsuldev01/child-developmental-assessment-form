import { Building2 } from "lucide-react";
import { redirect } from "next/navigation";

import { CenterRecoveryForm } from "@/components/admin/center-recovery-form";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CenterSetupPage() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { data: center, error } = await supabase
    .from("centers")
    .select("id")
    .maybeSingle();

  if (!error && center) redirect("/admin/dashboard");
  if (error) throw new Error("센터 정보를 확인하지 못했습니다.");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-50 px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-xl shadow-stone-900/5 sm:p-8">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700">
          <Building2 className="size-6" />
        </span>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-zinc-900">
          센터 정보를 준비해주세요
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          로그인 계정은 확인됐지만 연결된 센터 정보가 없습니다. 가입 때 입력한 센터 이름과 연락처로 복구할 수 있어요.
        </p>
        <CenterRecoveryForm />
      </section>
    </main>
  );
}
