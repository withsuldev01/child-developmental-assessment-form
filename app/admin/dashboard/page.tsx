import Link from "next/link";
import { ClipboardList, ExternalLink, Settings } from "lucide-react";
import { redirect } from "next/navigation";

import { signOut } from "@/app/admin/actions";
import { requireActiveCenterAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DashboardPagination } from "@/components/dashboard-pagination";
import { PublicFormLink } from "@/components/admin/public-form-link";
import { SECTION_03_QUESTIONS } from "@/lib/questions";

export const dynamic = "force-dynamic";

type ResponseRow = {
  id: string;
  payload: unknown;
  submitted_at: string;
};

type Center = {
  id: string;
  name: string;
  phone: string;
  admin_email: string;
  public_form_token: string;
};

const PAGE_SIZE = 10;

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireActiveCenterAdmin();
  const { page: pageParam } = await searchParams;
  const requestedPage = getPage(pageParam);
  const supabase = await createSupabaseServerClient();
  const [{ data: center, error: centerError }, { count, error: countError }] =
    await Promise.all([
      supabase.from("centers").select("id, name, phone, admin_email, public_form_token").maybeSingle(),
      supabase
        .from("survey_responses")
        .select("id", { count: "exact", head: true }),
    ]);

  if (centerError) {
    throw new Error("센터 정보를 불러오지 못했습니다.");
  }
  if (!center) redirect("/admin/setup");
  if (countError) {
    throw new Error("설문 응답을 불러오지 못했습니다.");
  }

  const totalResponses = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalResponses / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const { data: responses, error: responseError } = await supabase
    .from("survey_responses")
    .select("id, payload, submitted_at")
    .order("submitted_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (responseError) throw new Error("설문 응답을 불러오지 못했습니다.");

  return (
    <Dashboard
      center={center as Center}
      currentPage={page}
      responses={(responses ?? []) as ResponseRow[]}
      totalResponses={totalResponses}
    />
  );
}

function Dashboard({
  center,
  currentPage,
  responses,
  totalResponses,
}: {
  center: Center;
  currentPage: number;
  responses: ResponseRow[];
  totalResponses: number;
}) {
  return (
    <main className="min-h-dvh bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs font-medium tracking-wide text-orange-700">센터 관리자</p>
            <h1 className="mt-1 text-lg font-bold text-zinc-900">{center.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="rounded-lg">
              <Link href="/admin/settings">
                <Settings className="size-4" />
                설정
              </Link>
            </Button>
            <form action={signOut}>
              <Button type="submit" variant="outline" size="sm" className="rounded-lg">로그아웃</Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-sm font-medium text-zinc-500">센터 정보</p>
          <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <h2 className="text-xl font-bold text-zinc-900">{center.name}</h2>
            <p className="text-sm text-zinc-600">문의 {center.phone}</p>
          </div>
          <p className="mt-3 text-sm text-zinc-600">
            관리자 이메일 <span className="font-medium text-zinc-800">{center.admin_email}</span>
          </p>
        </section>

        <div className="mt-5">
          <PublicFormLink token={center.public_form_token} />
        </div>

        <section className="mt-7">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-orange-700">응답 관리</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">제출된 설문</h2>
            </div>
            <span className="text-sm text-zinc-500">총 {totalResponses}건</span>
          </div>

          {responses.length === 0 ? (
            <EmptyResponses />
          ) : (
            <>
              <ResponseList responses={responses} />
              <DashboardPagination
                currentPage={currentPage}
                pathname="/admin/dashboard"
                totalItems={totalResponses}
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function getPage(value?: string) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function EmptyResponses() {
  return (
    <div className="mt-4 flex min-h-70 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-5 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
        <ClipboardList className="size-6" />
      </span>
      <h3 className="mt-4 font-bold text-zinc-900">아직 제출된 설문이 없어요</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-600">
        센터 전용 설문 링크를 보호자에게 전달하면 제출 결과가 이곳에 표시됩니다.
      </p>
    </div>
  );
}

function ResponseList({ responses }: { responses: ResponseRow[] }) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="hidden grid-cols-[minmax(9rem,1fr)_minmax(9rem,1fr)_11rem_2.5rem] gap-4 border-b border-stone-100 bg-stone-50 px-5 py-3 text-xs font-semibold text-zinc-500 sm:grid">
        <span>아동 이름</span><span>보호자</span><span>제출 일시</span><span className="sr-only">상세</span>
      </div>
      <ul className="divide-y divide-stone-100">
        {responses.map((response) => {
          const summary = responseSummary(response.payload);
          return (
            <li key={response.id}>
              <Link href={`/admin/responses/${response.id}`} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-orange-50/50">
                <div className="min-w-0 sm:grid sm:flex-1 sm:grid-cols-[minmax(9rem,1fr)_minmax(9rem,1fr)_11rem] sm:gap-4">
                  <div className="min-w-0"><p className="truncate font-semibold text-zinc-900">{summary.childName}</p><p className="mt-1 truncate text-xs text-zinc-500">{summary.age}</p></div>
                  <p className="mt-1 truncate text-sm text-zinc-600 sm:mt-0">{summary.guardianName}</p>
                  <div className="mt-1 sm:mt-0"><p className="text-sm text-zinc-500">{formatSubmittedAt(response.submitted_at)}</p><p className="mt-1 truncate text-xs text-orange-700">{summary.screeningSummary}</p></div>
                </div>
                <ExternalLink className="size-4 shrink-0 text-zinc-400" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function responseSummary(payload: unknown) {
  if (!payload || typeof payload !== "object") return { childName: "이름 미입력", guardianName: "보호자 정보 없음", age: "생년월일 미입력", screeningSummary: "선별 결과 없음" };
  const basicInfo = (payload as { basicInfo?: unknown }).basicInfo;
  if (!basicInfo || typeof basicInfo !== "object") return { childName: "이름 미입력", guardianName: "보호자 정보 없음", age: "생년월일 미입력", screeningSummary: "선별 결과 없음" };
  const info = basicInfo as { childName?: unknown; guardianName?: unknown; birthDate?: unknown };
  const screening = (payload as { section03?: unknown }).section03;
  const section03 = screening && typeof screening === "object" ? screening as Record<string, unknown> : {};
  const selected = SECTION_03_QUESTIONS.filter((question) => section03[question.id] === "yes").map((question) => question.shortLabel);
  return {
    childName: typeof info.childName === "string" && info.childName.trim() ? info.childName : "이름 미입력",
    guardianName: typeof info.guardianName === "string" && info.guardianName.trim() ? info.guardianName : "보호자 정보 없음",
    age: typeof info.birthDate === "string" && info.birthDate ? `${info.birthDate} · ${formatAge(info.birthDate)}` : "생년월일 미입력",
    screeningSummary: selected.length > 0 ? `선별: ${selected.join(", ")}` : "선별: 해당 없음",
  };
}

function formatAge(birthDate: string) {
  const birth = new Date(`${birthDate}T00:00:00`);
  const now = new Date();
  if (Number.isNaN(birth.getTime()) || birth > now) return "나이 미확인";
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) { years -= 1; months += 12; }
  return `만 ${years}세 ${months}개월`;
}

function formatSubmittedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "날짜 미확인";
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
