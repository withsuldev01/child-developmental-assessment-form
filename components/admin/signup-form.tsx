"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";

import {
  signUp,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SignupForm() {
  const [state, formAction, pending] = useActionState(
    signUp,
    {},
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <FormMessage message={state.error} />}
      <FieldError message={state.fieldErrors?.centerName}>
        <Label htmlFor="centerName">센터 이름</Label>
        <Input id="centerName" name="centerName" autoComplete="organization" placeholder="OO 아동발달센터" aria-invalid={Boolean(state.fieldErrors?.centerName)} required className="mt-2 h-12" />
      </FieldError>
      <FieldError message={state.fieldErrors?.centerPhone}>
        <Label htmlFor="centerPhone">센터 연락처</Label>
        <Input id="centerPhone" name="centerPhone" type="tel" autoComplete="tel" inputMode="tel" placeholder="02-1234-5678" aria-invalid={Boolean(state.fieldErrors?.centerPhone)} required className="mt-2 h-12" />
      </FieldError>
      <FieldError message={state.fieldErrors?.email}>
        <Label htmlFor="email">관리자 이메일</Label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="admin@center.com" aria-invalid={Boolean(state.fieldErrors?.email)} required className="mt-2 h-12" />
      </FieldError>
      <FieldError message={state.fieldErrors?.password}>
        <Label htmlFor="password">비밀번호</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={Boolean(state.fieldErrors?.password)} required className="mt-2 h-12" />
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">영문과 숫자를 포함해 10자 이상 입력해주세요.</p>
      </FieldError>
      <FieldError message={state.fieldErrors?.passwordConfirm}>
        <Label htmlFor="passwordConfirm">비밀번호 확인</Label>
        <Input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" aria-invalid={Boolean(state.fieldErrors?.passwordConfirm)} required className="mt-2 h-12" />
      </FieldError>
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base">
        {pending && <LoaderCircle className="size-4 animate-spin" />}
        센터 가입하기
      </Button>
      <p className="text-center text-sm text-zinc-600">
        이미 계정이 있으신가요?{" "}
        <Link href="/admin/login" className="font-semibold text-orange-700 hover:underline">
          로그인
        </Link>
      </p>
      <p className="text-center text-xs leading-relaxed text-zinc-500">
        이메일 인증과 비밀번호 찾기는 현재 제공하지 않습니다. 이메일과 비밀번호를 안전하게 보관해주세요.
      </p>
    </form>
  );
}

function FieldError({ children, message }: { children: React.ReactNode; message?: string }) {
  return <div>{children}{message && <p className="mt-1.5 text-sm text-destructive">{message}</p>}</div>;
}

function FormMessage({ message }: { message: string }) {
  return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">{message}</p>;
}
