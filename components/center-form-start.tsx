"use client";

import { ArrowRight, Building2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useConsultationForm } from "@/lib/consultation-form";

export function CenterFormStart({
  center,
}: {
  center: { name: string; phone: string; publicFormToken: string };
}) {
  const router = useRouter();
  const { startCenterForm } = useConsultationForm();
  const [consented, setConsented] = useState(false);

  function start() {
    startCenterForm(center.publicFormToken, new Date().toISOString());
    router.push("/info");
  }

  return (
    <main className="flex min-h-dvh flex-col bg-linear-to-b from-amber-50 via-orange-50/50 to-rose-50 px-5 py-8 sm:justify-center">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl bg-white/90 p-6 shadow-xl shadow-orange-950/5 ring-1 ring-orange-100 sm:p-8">
          <span className="flex size-13 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Building2 className="size-7" />
          </span>
          <p className="mt-6 text-sm font-semibold text-orange-700">초기상담 발달 체크리스트</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">{center.name}</h1>
          <p className="mt-2 text-sm text-zinc-600">문의 {center.phone}</p>

          <div className="mt-7 rounded-2xl bg-stone-50 p-4 text-sm leading-relaxed text-zinc-600">
            <p className="font-semibold text-zinc-800">작성 전 안내</p>
            <p className="mt-2">작성에는 약 5분이 소요됩니다. 입력하신 정보와 답변은 초기상담을 위해 {center.name}에 전달됩니다.</p>
            <p className="mt-2">최종 제출 후에는 답변을 수정할 수 없어요.</p>
          </div>

          <div className="mt-4 flex gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm leading-relaxed text-emerald-900">
            <ShieldCheck className="mt-0.5 size-5 shrink-0" />
            <p>작성 중인 내용은 이 기기에만 임시 보관되며, 최종 제출할 때만 센터에 저장됩니다.</p>
          </div>

          <Label htmlFor="center-consent" className="mt-4 cursor-pointer items-start gap-3 rounded-2xl bg-stone-50 p-4 text-left text-sm leading-relaxed text-zinc-700">
            <Checkbox id="center-consent" checked={consented} onCheckedChange={(value) => setConsented(value === true)} className="mt-0.5" />
            <span>아동·보호자 기본정보와 설문 응답을 초기상담 목적으로 <strong>{center.name}</strong>에 제공·저장하는 것에 동의합니다.</span>
          </Label>

          <Button onClick={start} disabled={!consented} className="mt-8 h-14 w-full gap-2 rounded-2xl text-base font-bold shadow-lg shadow-orange-900/15 hover:bg-orange-800 disabled:bg-zinc-300 disabled:text-zinc-500 disabled:opacity-100 disabled:shadow-none">
            설문 시작하기 <ArrowRight className="size-5" />
          </Button>
        </div>
      </div>
    </main>
  );
}
