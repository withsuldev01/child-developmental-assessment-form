import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { WorkspaceSettingsForm } from "@/components/super/workspace-settings-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/super-admin";
import { getWorkspaceSettingsSummary } from "@/lib/workspace-settings";

export const dynamic = "force-dynamic";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireSuperAdmin();
  const [settings, query] = await Promise.all([getWorkspaceSettingsSummary(), searchParams]);
  return <main className="min-h-dvh bg-stone-50 px-5 py-8 sm:px-8"><div className="mx-auto w-full max-w-3xl"><Button asChild variant="ghost" className="-ml-3 rounded-lg"><Link href="/super/dashboard"><ArrowLeft className="size-4" />운영 콘솔</Link></Button><p className="mt-5 text-sm font-medium text-orange-700">공용 Google Workspace</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">저장 및 인증 설정</h1><p className="mt-2 text-sm leading-relaxed text-zinc-600">모든 센터의 PNG 결과지와 접수대장은 여기에서 지정한 공용 위치에 저장됩니다.</p>{query.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{query.error}</p>}{query.success === "connected" && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Google Workspace 계정을 연결했어요. 이제 저장 위치를 확인해 주세요.</p>}<div className="mt-6"><WorkspaceSettingsForm driveFolderId={settings.driveFolderId} spreadsheetId={settings.spreadsheetId} accountEmail={settings.accountEmail} oauthConnected={settings.hasDatabaseOAuth || settings.hasLegacyOAuth} /></div></div></main>;
}
