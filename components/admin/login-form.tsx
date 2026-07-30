"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";

import {
  signIn,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    signIn,
    {},
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <FormMessage message={state.error} />}
      <FieldError message={state.fieldErrors?.email}>
        <Label htmlFor="email">이메일</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="admin@center.com"
          aria-invalid={Boolean(state.fieldErrors?.email)}
          required
          className="mt-2 h-12"
        />
      </FieldError>
      <FieldError message={state.fieldErrors?.password}>
        <Label htmlFor="password">비밀번호</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(state.fieldErrors?.password)}
          required
          className="mt-2 h-12"
        />
      </FieldError>
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base">
        {pending && <LoaderCircle className="size-4 animate-spin" />}
        로그인
      </Button>
      <p className="text-center text-sm text-zinc-600">
        처음 이용하시나요?{" "}
        <Link href="/admin/signup" className="font-semibold text-orange-700 hover:underline">
          센터 가입하기
        </Link>
      </p>
      <p className="pt-3 text-center text-xs text-zinc-400">
        <Link href="/super/login" className="transition-colors hover:text-zinc-600 hover:underline">
          슈퍼 관리자 로그인
        </Link>
      </p>
    </form>
  );
}

function FieldError({
  children,
  message,
}: {
  children: React.ReactNode;
  message?: string;
}) {
  return (
    <div>
      {children}
      {message && <p className="mt-1.5 text-sm text-destructive">{message}</p>}
    </div>
  );
}

function FormMessage({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
      {message}
    </p>
  );
}
