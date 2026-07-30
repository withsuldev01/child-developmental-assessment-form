"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import { beginWorkspaceOAuth, saveWorkspaceDestinationsAction } from "@/app/super/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WorkspaceSettingsForm({ driveFolderId, spreadsheetId, accountEmail, oauthConnected }: { driveFolderId: string; spreadsheetId: string; accountEmail: string | null; oauthConnected: boolean }) {
  const [state, action, pending] = useActionState(saveWorkspaceDestinationsAction, {});
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm font-medium text-orange-700">Google 계정</p>
        <h2 className="mt-1 text-lg font-bold text-zinc-900">공용 Workspace 인증</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">Drive 저장, Sheets 기록, 이메일 발송에 사용할 @with-slv.com 계정을 연결합니다.</p>
        <p className="mt-4 rounded-lg bg-stone-50 px-3 py-2 text-sm text-zinc-700">{oauthConnected ? `연결됨: ${accountEmail ?? "기존 배포 환경 인증"}` : "연결된 계정이 없습니다."}</p>
        <form action={beginWorkspaceOAuth} className="mt-4"><Button type="submit" variant="outline" className="rounded-xl">Google 계정 연결 또는 변경</Button></form>
      </section>
      <form action={action} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm font-medium text-orange-700">공용 저장 위치</p>
        <h2 className="mt-1 text-lg font-bold text-zinc-900">Drive와 접수대장</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">저장 전에 현재 Google 계정의 폴더·시트 접근 권한을 확인합니다.</p>
        {state.error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
        {state.success && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{state.success}</p>}
        <div className="mt-5 space-y-5"><div><Label htmlFor="driveFolder">Google Drive 결과지 폴더 URL 또는 ID</Label><Input id="driveFolder" name="driveFolder" defaultValue={driveFolderId} className="mt-2 h-11" required /></div><div><Label htmlFor="spreadsheet">Google Sheets 접수대장 URL 또는 ID</Label><Input id="spreadsheet" name="spreadsheet" defaultValue={spreadsheetId} className="mt-2 h-11" required /></div></div>
        <Button type="submit" disabled={pending} className="mt-6 h-11 rounded-xl">{pending && <LoaderCircle className="size-4 animate-spin" />}연결 확인 후 저장</Button>
      </form>
    </div>
  );
}
