import Link from "next/link";
import { ArrowLeft, ExternalLink, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DashboardPagination } from "@/components/dashboard-pagination";
import { Input } from "@/components/ui/input";
import { requireSuperAdmin } from "@/lib/super-admin";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

type Response = { id: string; submitted_at: string; payload: { basicInfo?: { childName?: string; guardianName?: string } }; centers: { name: string } | null };
const PAGE_SIZE = 10;

export default async function SuperResponsesPage({ searchParams }: { searchParams: Promise<{ center?: string; child?: string; page?: string }> }) {
  await requireSuperAdmin();
  const { center = "", child = "", page: pageParam } = await searchParams;
  const requestedPage = getPage(pageParam);
  const service = createSupabaseServiceClient();
  let countQuery = service.from("survey_responses").select("id, centers!inner(name)", { count: "exact", head: true });
  if (center.trim()) countQuery = countQuery.ilike("centers.name", `%${escapeLike(center.trim())}%`);
  if (child.trim()) countQuery = countQuery.ilike("payload->basicInfo->>childName", `%${escapeLike(child.trim())}%`);
  const { count, error: countError } = await countQuery;
  if (countError) throw new Error("전체 응답을 불러오지 못했습니다.");

  const totalResponses = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalResponses / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  let query = service
    .from("survey_responses")
    .select("id, submitted_at, payload, centers!inner(name)")
    .order("submitted_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (center.trim()) query = query.ilike("centers.name", `%${escapeLike(center.trim())}%`);
  if (child.trim()) query = query.ilike("payload->basicInfo->>childName", `%${escapeLike(child.trim())}%`);
  const { data, error } = await query;
  if (error) throw new Error("전체 응답을 불러오지 못했습니다.");
  const responses = (data ?? []) as unknown as Response[];
  return <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8"><div className="mx-auto w-full max-w-6xl"><Button asChild variant="ghost" className="-ml-3 rounded-lg"><Link href="/super/dashboard"><ArrowLeft className="size-4" />센터 관리</Link></Button><p className="mt-5 text-sm font-medium text-orange-700">슈퍼 관리자</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">전체 설문 응답</h1><p className="mt-2 text-sm text-zinc-600">최신 제출 순으로 10건씩 표시합니다.</p><form className="mt-6 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input name="center" defaultValue={center} placeholder="센터명으로 필터" className="h-11 bg-white" /><Input name="child" defaultValue={child} placeholder="아동 이름으로 검색" className="h-11 bg-white" /><Button type="submit" variant="outline" className="h-11 rounded-xl"><Search className="size-4" />검색</Button></form><section className="mt-5 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"><div className="hidden grid-cols-[minmax(9rem,1fr)_minmax(8rem,1fr)_10rem_2rem] gap-4 border-b border-stone-100 bg-stone-50 px-5 py-3 text-xs font-semibold text-zinc-500 sm:grid"><span>센터</span><span>아동 이름</span><span>제출 일시</span><span className="sr-only">상세</span></div>{responses.length === 0 ? <p className="px-5 py-12 text-center text-sm text-zinc-500">조건에 맞는 설문 응답이 없습니다.</p> : <ul className="divide-y divide-stone-100">{responses.map((response) => { const basic = response.payload?.basicInfo; return <li key={response.id}><Link href={`/super/responses/${response.id}`} className="block px-5 py-4 transition-colors hover:bg-orange-50/50 sm:grid sm:grid-cols-[minmax(9rem,1fr)_minmax(8rem,1fr)_10rem_2rem] sm:items-center sm:gap-4"><div><p className="font-semibold text-zinc-900">{response.centers?.name ?? "센터 미확인"}</p><p className="mt-1 text-xs text-zinc-500 sm:hidden">{formatDate(response.submitted_at)}</p></div><p className="mt-1 text-sm text-zinc-700 sm:mt-0">{basic?.childName?.trim() || "이름 미입력"}</p><p className="hidden text-sm text-zinc-500 sm:block">{formatDate(response.submitted_at)}</p><ExternalLink className="mt-2 size-4 text-zinc-400 sm:mt-0" /></Link></li>; })}</ul>}<div className="px-5 pb-4"><DashboardPagination currentPage={page} pathname="/super/responses" searchParams={{ center, child }} totalItems={totalResponses} /></div></section></div></main>;
}
function getPage(value?: string) { const page = Number(value); return Number.isInteger(page) && page > 0 ? page : 1; }
function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "날짜 미확인" : new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(date); }
function escapeLike(value: string) { return value.replace(/[%,_]/g, "\\$&"); }
