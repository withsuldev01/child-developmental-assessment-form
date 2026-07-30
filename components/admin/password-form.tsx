"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import {
  changePassword,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePassword,
    {},
  );

  return (
    <form action={formAction} className="mt-6 max-w-md space-y-5">
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      {state.success && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{state.success}</p>}
      <PasswordField id="currentPassword" label="현재 비밀번호" autoComplete="current-password" error={state.fieldErrors?.currentPassword} />
      <PasswordField id="password" label="새 비밀번호" autoComplete="new-password" error={state.fieldErrors?.password} />
      <PasswordField id="passwordConfirm" label="새 비밀번호 확인" autoComplete="new-password" error={state.fieldErrors?.passwordConfirm} />
      <p className="text-xs leading-relaxed text-zinc-500">영문과 숫자를 포함해 10자 이상 입력해주세요.</p>
      <Button type="submit" disabled={pending} className="h-11 rounded-xl px-5">
        {pending && <LoaderCircle className="size-4 animate-spin" />}
        비밀번호 변경
      </Button>
    </form>
  );
}

function PasswordField({ id, label, autoComplete, error }: { id: string; label: string; autoComplete: string; error?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} type="password" autoComplete={autoComplete} aria-invalid={Boolean(error)} required className="mt-2 h-11" />
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  );
}
