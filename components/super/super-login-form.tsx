"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import { signInSuper } from "@/app/super/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SuperLoginForm({ unauthorized = false }: { unauthorized?: boolean }) {
  const [state, action, pending] = useActionState(signInSuper, unauthorized ? { error: "슈퍼 관리자 권한이 없는 계정입니다." } : {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">{state.error}</p>}
      <div><Label htmlFor="email">이메일</Label><Input id="email" name="email" type="email" autoComplete="email" required className="mt-2 h-12" /></div>
      <div><Label htmlFor="password">비밀번호</Label><Input id="password" name="password" type="password" autoComplete="current-password" required className="mt-2 h-12" /></div>
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base">{pending && <LoaderCircle className="size-4 animate-spin" />}로그인</Button>
    </form>
  );
}
