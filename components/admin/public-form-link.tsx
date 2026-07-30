"use client";

import * as React from "react";
import { Copy, ExternalLink, MailCheck, RotateCw, Share2 } from "lucide-react";

import { regeneratePublicFormLink, sendTestNotificationEmail, type AuthActionState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: AuthActionState = {};

export function PublicFormLink({ token }: { token: string }) {
  const [state, action, pending] = React.useActionState(
    regeneratePublicFormLink,
    INITIAL_STATE,
  );
  const [emailState, emailAction, emailPending] = React.useActionState(
    sendTestNotificationEmail,
    INITIAL_STATE,
  );
  const [copied, setCopied] = React.useState(false);
  const href = `/form/${token}`;

  async function copyLink() {
    await navigator.clipboard.writeText(new URL(href, window.location.origin).toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function shareLink() {
    const url = new URL(href, window.location.origin).toString();
    if (navigator.share) {
      await navigator.share({ title: "초기상담 발달 체크리스트", url });
      return;
    }
    await copyLink();
  }

  return (
    <section className="rounded-2xl border border-orange-200 bg-orange-50/50 p-5 shadow-sm sm:p-6">
      <p className="text-sm font-semibold text-orange-800">센터 전용 설문 링크</p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-600">보호자에게 이 링크만 전달하세요. 제출된 설문은 이 센터의 목록에만 저장됩니다.</p>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-orange-100 bg-white px-3 py-2.5">
        <p className="min-w-0 flex-1 truncate text-sm text-zinc-700">{href}</p>
        <a href={href} target="_blank" rel="noreferrer" aria-label="공개 설문 미리보기" className="rounded-lg p-1.5 text-zinc-500 hover:bg-stone-100 hover:text-zinc-800"><ExternalLink className="size-4" /></a>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => void copyLink()} className="rounded-xl"><Copy className="size-4" />{copied ? "복사됨" : "링크 복사"}</Button>
        <Button type="button" variant="outline" onClick={() => void shareLink()} className="rounded-xl"><Share2 className="size-4" />공유</Button>
        <form action={action} className="sm:ml-auto">
          <Button type="submit" variant="ghost" disabled={pending} className="rounded-xl text-zinc-600"><RotateCw className="size-4" />{pending ? "재발급 중..." : "링크 재발급"}</Button>
        </form>
      </div>
      {state.error && <p role="alert" className="mt-3 text-sm text-red-700">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-sm text-emerald-700">{state.success}</p>}
      <div className="mt-5 border-t border-orange-200 pt-4">
        <p className="text-sm font-semibold text-zinc-800">이메일 알림 점검</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-600">가입한 관리자 이메일로 테스트 메일을 한 통 발송합니다.</p>
        <form action={emailAction} className="mt-3">
          <Button type="submit" variant="outline" disabled={emailPending} className="rounded-xl"><MailCheck className="size-4" />{emailPending ? "발송 중..." : "테스트 이메일 보내기"}</Button>
        </form>
        {emailState.error && <p role="alert" className="mt-3 text-sm text-red-700">{emailState.error}</p>}
        {emailState.success && <p role="status" className="mt-3 text-sm text-emerald-700">{emailState.success}</p>}
      </div>
    </section>
  );
}
