import Link from "next/link";
import { ExternalLink, FolderCog, Search, ShieldCheck } from "lucide-react";

import { signOutSuper } from "@/app/super/actions";
import { DashboardPagination } from "@/components/dashboard-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireSuperAdmin } from "@/lib/super-admin";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

type Center = { id: string; name: string; phone: string; admin_email: string; account_status: "active" | "suspended"; created_at: string };
const PAGE_SIZE = 10;

export default async function SuperDashboardPage({ searchParams }: { searchParams: Promise<{ center?: string; page?: string }> }) {
  await requireSuperAdmin();
  const { center: search = "", page: pageParam } = await searchParams;
  const requestedPage = getPage(pageParam);
  const service = createSupabaseServiceClient();
  let countQuery = service.from("centers").select("id", { count: "exact", head: true });
  if (search.trim()) countQuery = countQuery.ilike("name", `%${escapeLike(search.trim())}%`);
  const { count, error: countError } = await countQuery;
  if (countError) throw new Error("센터 목록을 불러오지 못했습니다.");

  const totalCenters = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCenters / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  let query = service
    .from("centers")
    .select("id, name, phone, admin_email, account_status, created_at")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (search.trim()) query = query.ilike("name", `%${escapeLike(search.trim())}%`);
  const { data, error } = await query;
  if (error) throw new Error("센터 목록을 불러오지 못했습니다.");
  const centers = (data ?? []) as Center[];

  return <main className="min-h-dvh bg-stone-50"><Header /><div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8"><section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium text-orange-700">슈퍼 관리자</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">가입 센터 관리</h1><p className="mt-2 text-sm text-zinc-600">센터 정보, 로그인 계정, 이용 상태를 관리합니다.</p></div><Button asChild variant="outline" className="rounded-xl"><Link href="/super/responses">전체 응답 조회</Link></Button></section><form className="mt-6 flex max-w-lg gap-2"><Input name="center" defaultValue={search} placeholder="센터명으로 검색" className="h-11 bg-white" /><Button type="submit" variant="outline" className="h-11 rounded-xl"><Search className="size-4" />검색</Button></form><section className="mt-5 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"><div className="grid grid-cols-[minmax(11rem,1fr)_auto] gap-4 border-b border-stone-100 bg-stone-50 px-5 py-3 text-xs font-semibold text-zinc-500 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1fr)_7rem_2rem]"><span>센터</span><span className="hidden sm:block">관리자 이메일</span><span>상태</span><span className="sr-only">상세</span></div>{centers.length === 0 ? <p className="px-5 py-12 text-center text-sm text-zinc-500">표시할 센터가 없습니다.</p> : <ul className="divide-y divide-stone-100">{centers.map((center) => <li key={center.id}><Link href={`/super/centers/${center.id}`} className="grid grid-cols-[minmax(11rem,1fr)_auto] items-center gap-4 px-5 py-4 transition-colors hover:bg-orange-50/50 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1fr)_7rem_2rem]"><div className="min-w-0"><p className="truncate font-semibold text-zinc-900">{center.name}</p><p className="mt-1 text-xs text-zinc-500">{center.phone}</p></div><p className="hidden truncate text-sm text-zinc-600 sm:block">{center.admin_email}</p><span className={center.account_status === "active" ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700" : "rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-zinc-600"}>{center.account_status === "active" ? "활성" : "중지"}</span><ExternalLink className="size-4 text-zinc-400" /></Link></li>)}</ul>}<div className="px-5 pb-4"><DashboardPagination currentPage={page} pathname="/super/dashboard" searchParams={{ center: search }} totalItems={totalCenters} /></div></section></div></main>;
}

function Header() { return <header className="border-b border-stone-200 bg-white"><div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8"><Link href="/super/dashboard" className="flex items-center gap-2.5 text-zinc-900"><span className="flex size-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700"><ShieldCheck className="size-5" /></span><span className="flex flex-col leading-tight"><span className="text-sm font-bold">슈퍼 관리자</span><span className="mt-0.5 text-xs font-medium text-orange-700">운영 콘솔</span></span></Link><div className="flex items-center gap-2"><Button asChild variant="ghost" size="sm" className="rounded-lg"><Link href="/super/workspace"><FolderCog className="size-4" />저장 설정</Link></Button><form action={signOutSuper}><Button type="submit" variant="outline" size="sm" className="rounded-lg">로그아웃</Button></form></div></div></header>; }
function getPage(value?: string) { const page = Number(value); return Number.isInteger(page) && page > 0 ? page : 1; }
function escapeLike(value: string) { return value.replace(/[%,_]/g, "\\$&"); }
