"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import { restoreCenter } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

export function CenterRecoveryForm() {
  const [state, formAction, pending] = useActionState(restoreCenter, {});

  return (
    <form action={formAction} className="mt-6">
      {state.error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="h-11 rounded-xl px-5">
        {pending && <LoaderCircle className="size-4 animate-spin" />}
        센터 정보 복구하기
      </Button>
    </form>
  );
}
