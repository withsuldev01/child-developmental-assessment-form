import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { CenterEditor } from "@/components/super/center-editor";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/super-admin";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export default async function SuperCenterPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperAdmin();
  const { id } = await params;
  const service = createSupabaseServiceClient();
  const { data: center, error } = await service.from("centers").select("id, name, phone, admin_email, account_status, created_at").eq("id", id).maybeSingle();
  if (error) throw new Error("센터 정보를 불러오지 못했습니다.");
  if (!center) notFound();
  return <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8"><div className="mx-auto w-full max-w-3xl"><Button asChild variant="ghost" className="-ml-3 rounded-lg"><Link href="/super/dashboard"><ArrowLeft className="size-4" />센터 목록</Link></Button><p className="mt-5 text-sm font-medium text-orange-700">센터 계정</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">{center.name}</h1><p className="mt-2 text-sm text-zinc-600">센터 관리자 로그인 및 알림 이메일을 함께 관리합니다.</p><section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><CenterEditor center={center as { id: string; name: string; phone: string; admin_email: string; account_status: "active" | "suspended" }} /></section></div></main>;
}
