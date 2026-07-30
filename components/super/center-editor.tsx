"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import { updateCenterBySuperAdmin } from "@/app/super/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Center = { id: string; name: string; phone: string; admin_email: string; account_status: "active" | "suspended" };

export function CenterEditor({ center }: { center: Center }) {
  const [state, action, pending] = useActionState(updateCenterBySuperAdmin, {});
  return (
    <form action={action} className="mt-6 space-y-5">
      <input type="hidden" name="centerId" value={center.id} />
      {state.error && <Message value={state.error} />}
      {state.success && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-800">{state.success}</p>}
      <Field label="센터 이름" error={state.fieldErrors?.name}><Input name="name" defaultValue={center.name} required className="mt-2 h-11" /></Field>
      <Field label="센터 연락처" error={state.fieldErrors?.phone}><Input name="phone" type="tel" defaultValue={center.phone} required className="mt-2 h-11" /></Field>
      <Field label="관리자 이메일" error={state.fieldErrors?.email}><Input name="email" type="email" defaultValue={center.admin_email} required className="mt-2 h-11" /><p className="mt-1.5 text-xs text-zinc-500">변경 즉시 새 이메일로 로그인하며, 알림도 이 주소로 발송됩니다.</p></Field>
      <Field label="계정 상태"><select name="accountStatus" defaultValue={center.account_status} className="mt-2 h-11 w-full rounded-lg border border-input bg-input/30 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"><option value="active">활성</option><option value="suspended">일시중지</option></select><p className="mt-1.5 text-xs text-zinc-500">일시중지하면 센터 로그인과 신규 설문 제출이 중지됩니다.</p></Field>
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
        <h2 className="font-semibold text-zinc-900">비밀번호 초기화</h2>
        <p className="mt-1 text-sm leading-relaxed text-zinc-600">새 비밀번호를 직접 정해 센터 담당자에게 안전한 방식으로 전달하세요.</p>
        <Field label="새 비밀번호" error={state.fieldErrors?.password}><Input name="password" type="password" autoComplete="new-password" className="mt-2 h-11" /><p className="mt-1.5 text-xs text-zinc-500">영문과 숫자를 포함해 10자 이상</p></Field>
        <Field label="새 비밀번호 확인" error={state.fieldErrors?.passwordConfirm} className="mt-4"><Input name="passwordConfirm" type="password" autoComplete="new-password" className="mt-2 h-11" /></Field>
      </div>
      <Button type="submit" disabled={pending} className="h-11 rounded-xl">{pending && <LoaderCircle className="size-4 animate-spin" />}저장</Button>
    </form>
  );
}

function Field({ label, error, children, className = "" }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return <div className={className}><Label>{label}</Label>{children}{error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}</div>;
}
function Message({ value }: { value: string }) { return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">{value}</p>; }
