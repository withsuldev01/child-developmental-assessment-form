import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type ResponsePayload = {
  basicInfo?: {
    childName?: string;
    gender?: "male" | "female" | null;
    birthDate?: string | null;
    guardianName?: string;
    guardianPhone?: string;
  };
  section02?: Record<string, "yes" | "no">;
  section03?: Record<string, "yes" | "no">;
  section04?: Record<string, Record<string, "yes" | "no">>;
  section05_lifestyle?: { mediaTime?: string | null; mediaTimeOtherText?: string };
  additional?: { note?: string; hopes?: string };
};

const MEDIA_TIME_LABELS: Record<string, string> = {
  under30m: "30분 이하",
  over30m_under1h: "30분 초과 ~ 1시간 이하",
  over1h_under2h: "1시간 초과 ~ 2시간 이하",
  over2h_under3h: "2시간 초과 ~ 3시간 이하",
  over3h: "3시간 초과",
  other: "기타",
};

export default async function ResponseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: response, error } = await supabase
    .from("survey_responses")
    .select("id, payload, form_version, started_at, submitted_at")
    .eq("id", id)
    .single();

  if (error || !response) notFound();
  const payload = (response.payload ?? {}) as ResponsePayload;
  const basicInfo = payload.basicInfo ?? {};

  return (
    <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <Button asChild variant="ghost" className="-ml-3 rounded-lg">
          <Link href="/admin/dashboard"><ArrowLeft className="size-4" />제출된 설문</Link>
        </Button>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-orange-700">설문 응답</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
              {basicInfo.childName?.trim() || "이름 미입력"}
            </h1>
          </div>
          <p className="text-sm text-zinc-500">제출 {formatDate(response.submitted_at)}</p>
        </div>

        <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-zinc-900">기본 정보</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="아동 이름" value={basicInfo.childName} />
            <Info label="성별" value={basicInfo.gender === "male" ? "남" : basicInfo.gender === "female" ? "여" : undefined} />
            <Info label="생년월일" value={basicInfo.birthDate} />
            <Info label="보호자 이름" value={basicInfo.guardianName} />
            <Info label="보호자 연락처" value={basicInfo.guardianPhone} />
            <Info label="설문 버전" value={response.form_version} />
          </dl>
        </section>

        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-zinc-900">응답 요약</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="02 기본 확인 중 예" value={`${yesCount(payload.section02)}개`} />
            <Info label="03 빠른 선별 중 예" value={`${yesCount(payload.section03)}개`} />
            <Info label="04 상세 체크 중 예" value={`${detailYesCount(payload.section04)}개`} />
            <Info label="미디어 시청 시간" value={mediaTimeLabel(payload.section05_lifestyle)} />
          </dl>
          {(payload.additional?.note || payload.additional?.hopes) && (
            <div className="mt-6 border-t border-stone-100 pt-5">
              {payload.additional?.note && <TextAnswer label="추가로 알리고 싶은 점" value={payload.additional.note} />}
              {payload.additional?.hopes && <TextAnswer label="상담 희망사항" value={payload.additional.hopes} className="mt-5" />}
            </div>
          )}
        </section>

        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-zinc-900">원본 응답</h2>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">상세 문항 표시와 PDF 다운로드는 설문 저장 연결 단계에서 추가됩니다.</p>
          <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-stone-950 p-4 text-xs leading-relaxed whitespace-pre-wrap break-all text-stone-100">{JSON.stringify(payload, null, 2)}</pre>
        </section>
      </div>
    </main>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-sm text-zinc-500">{label}</dt><dd className="mt-1 font-medium text-zinc-900">{value?.trim() || "—"}</dd></div>;
}

function TextAnswer({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return <div className={className}><h3 className="text-sm font-semibold text-zinc-800">{label}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-600">{value}</p></div>;
}

function yesCount(answers?: Record<string, "yes" | "no">) {
  return Object.values(answers ?? {}).filter((answer) => answer === "yes").length;
}

function detailYesCount(details?: Record<string, Record<string, "yes" | "no">>) {
  return Object.values(details ?? {}).reduce((count, answers) => count + yesCount(answers), 0);
}

function mediaTimeLabel(lifestyle?: ResponsePayload["section05_lifestyle"]) {
  if (!lifestyle?.mediaTime) return "—";
  if (lifestyle.mediaTime === "other") return lifestyle.mediaTimeOtherText || "기타";
  return MEDIA_TIME_LABELS[lifestyle.mediaTime] ?? "—";
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "날짜 미확인" : new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
