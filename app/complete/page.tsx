"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CircleCheckBig,
  CloudUpload,
  FileText,
  ImageDown,
  RotateCcw,
  Share2,
} from "lucide-react";

import { StepProgress } from "@/components/step-progress";
import { PdfPreviewOverlay } from "@/components/pdf-preview-overlay";
import { PrintableForm } from "@/components/printable-form";
import { Button } from "@/components/ui/button";
import { useConsultationForm } from "@/lib/consultation-form";
import {
  buildReportImageFileName,
  createReportImageFile,
  saveReportImage,
  saveReportImageFile,
  shareReportImageFile,
} from "@/lib/report-image";

const PREV_STEP = "/review";

type DriveSaveState = "preparing" | "saving" | "saved" | "error" | "not-applicable";

export default function CompletePage() {
  const router = useRouter();
  const { form, update, clear } = useConsultationForm();
  const isCenterSubmission = Boolean(form.meta.publicFormToken);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [reportImageFile, setReportImageFile] = React.useState<File | null>(null);
  const [imagePreparing, setImagePreparing] = React.useState(true);
  const [imagePrepareError, setImagePrepareError] = React.useState(false);
  const [imageSaving, setImageSaving] = React.useState(false);
  const [imageSharing, setImageSharing] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);
  const [shareError, setShareError] = React.useState(false);
  const [driveSaveState, setDriveSaveState] =
    React.useState<DriveSaveState>(isCenterSubmission ? "preparing" : "not-applicable");
  const [driveSaveError, setDriveSaveError] = React.useState("");
  const imageSourceRef = React.useRef<HTMLDivElement>(null);
  const uploadAttemptedRef = React.useRef<string | null>(null);
  const reportImageFileName = React.useMemo(
    () => buildReportImageFileName(form),
    [form],
  );

  // 완료 시각과 제출 ID를 한 번 기록한다. 제출 ID는 Drive 저장 재시도의 중복을 막는다.
  React.useEffect(() => {
    update((prev) =>
      prev.meta.completedAt && prev.meta.submissionId
        ? prev
        : {
            ...prev,
            meta: {
              ...prev.meta,
              completedAt: prev.meta.completedAt ?? new Date().toISOString(),
              submissionId: prev.meta.submissionId ?? window.crypto.randomUUID(),
            },
          },
    );
  }, [update]);

  React.useEffect(() => {
    const source = imageSourceRef.current;
    if (!source) return;
    // 저장·이메일 발송 결과만 바뀌어도 폼 객체가 갱신된다. 같은 제출본은 이미
    // 업로드를 시작했다면 이미지 생성 상태를 다시 초기화하지 않는다.
    if (
      form.meta.submissionId &&
      uploadAttemptedRef.current === form.meta.submissionId
    ) {
      return;
    }

    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      setReportImageFile(null);
      setImagePreparing(true);
      setImagePrepareError(false);
      setShareError(false);
      setDriveSaveState(isCenterSubmission ? "preparing" : "not-applicable");
      setDriveSaveError("");

      void createReportImageFile(source, reportImageFileName)
        .then((file) => {
          if (!cancelled) setReportImageFile(file);
        })
        .catch(() => {
          if (!cancelled) setImagePrepareError(true);
        })
        .finally(() => {
          if (!cancelled) setImagePreparing(false);
        });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [form, isCenterSubmission, reportImageFileName]);

  const uploadToCenterDrive = React.useCallback(
    async (file: File, submissionId: string) => {
      try {
        setDriveSaveError("");
        setDriveSaveState("saving");

        const body = new FormData();
        // 파일명에도 개인정보가 실리지 않도록 전송 시에는 고정 파일명을 사용한다.
        body.append("image", file, "initial-consultation.png");
        body.append("submissionId", submissionId);
        if (form.meta.publicFormToken) {
          body.append("publicFormToken", form.meta.publicFormToken);
        }
        const response = await fetch("/api/reports", {
          method: "POST",
          body,
        });
        const result = (await response.json().catch(() => null)) as {
          message?: string;
          notificationEmailSent?: boolean;
        } | null;

        if (!response.ok) {
          throw new Error(result?.message ?? "관리자에게 전송하지 못했어요.");
        }

        update((prev) => ({
          ...prev,
          meta: {
            ...prev.meta,
            notificationEmailSent:
              typeof result?.notificationEmailSent === "boolean"
                ? result.notificationEmailSent
                : prev.meta.notificationEmailSent,
          },
        }));
        setDriveSaveState("saved");
      } catch (error) {
        setDriveSaveState("error");
        setDriveSaveError(
          error instanceof Error
            ? error.message
            : "관리자에게 전송하지 못했어요. 다시 시도해주세요.",
        );
      }
    },
    [form, update],
  );

  // 이미지 준비가 끝나면 결과지를 Drive와 접수대장에 자동 저장한다.
  React.useEffect(() => {
    const submissionId = form.meta.submissionId;
    if (
      !submissionId ||
      !reportImageFile ||
      !isCenterSubmission ||
      imagePreparing ||
      imagePrepareError ||
      uploadAttemptedRef.current === submissionId
    ) {
      return;
    }

    uploadAttemptedRef.current = submissionId;
    void uploadToCenterDrive(reportImageFile, submissionId);
  }, [
    form.meta.submissionId,
    isCenterSubmission,
    imagePrepareError,
    imagePreparing,
    reportImageFile,
    uploadToCenterDrive,
  ]);

  function handleReset() {
    clear();
    router.push(form.meta.publicFormToken ? `/form/${form.meta.publicFormToken}` : "/");
  }

  async function handleSaveImage() {
    const source = imageSourceRef.current;
    if (!source) return;

    try {
      setImageError(false);
      setImageSaving(true);
      if (reportImageFile) {
        saveReportImageFile(reportImageFile);
      } else {
        await saveReportImage(source, reportImageFileName);
      }
    } catch {
      setImageError(true);
    } finally {
      setImageSaving(false);
    }
  }

  async function handleShareImage() {
    const source = imageSourceRef.current;
    if (!source || !reportImageFile) return;

    try {
      setShareError(false);
      setImageSharing(true);
      await shareReportImageFile(reportImageFile);
    } catch {
      setShareError(true);
    } finally {
      setImageSharing(false);
    }
  }

  function handleRetryDriveSave() {
    if (!reportImageFile || !form.meta.submissionId) return;
    uploadAttemptedRef.current = null;
    void uploadToCenterDrive(reportImageFile, form.meta.submissionId);
  }

  return (
    <>
      {/* 완료 화면 (인쇄 시에는 오버레이만 출력되도록 숨김) */}
      <main className="flex min-h-dvh flex-col bg-linear-to-b from-amber-50 via-orange-50/50 to-rose-50 print:hidden">
        {/* 헤더 */}
        <header className="sticky top-0 z-10 border-b border-orange-100/70 bg-amber-50/80 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
          <div className="mx-auto flex w-full max-w-md items-center gap-2 px-4 py-3">
            <button
              type="button"
              onClick={() => router.push(PREV_STEP)}
              aria-label="뒤로 가기"
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-orange-100/70 focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none active:bg-orange-100"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="flex-1">
              <p className="text-xs font-medium text-orange-700">8 / 8 단계</p>
              <h1 className="text-base font-bold text-zinc-900">작성 완료</h1>
            </div>
          </div>
          <StepProgress step={8} total={8} className="h-1 rounded-none bg-orange-100" />
        </header>

        {/* 본문 */}
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-8 pb-28">
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-primary/10">
              <CircleCheckBig className="size-11 text-primary" strokeWidth={2} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-zinc-900">
              작성이 완료되었어요
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              {isCenterSubmission
                ? "작성 내용은 관리자에게 자동으로 전달됩니다."
                : "작성 내용은 이 기기에만 저장됩니다."}
              <br />
              아래 버튼으로 보호자·상담사에게 별도로 공유할 수 있어요.
            </p>

            <div
              role="status"
              aria-live="polite"
              className="mt-5 w-full max-w-xs rounded-2xl border border-orange-100 bg-white/80 px-4 py-3 text-left shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <CloudUpload className="size-5 shrink-0 text-primary" />
                <p className="text-sm font-bold leading-relaxed text-zinc-800">
                  {driveSaveState === "preparing"
                    ? "관리자에게 전송 준비 중이에요…"
                    : driveSaveState === "saving"
                      ? "관리자에게 전송 중이에요…"
                      : driveSaveState === "saved"
                        ? "결과지와 접수대장 저장이 완료되었어요."
                        : driveSaveState === "not-applicable"
                          ? "센터 설문 링크에서 작성한 결과지만 센터에 저장됩니다."
                          : driveSaveError}
                </p>
              </div>
              {isCenterSubmission && form.meta.notificationEmailSent === true && (
                <p className="mt-2 text-xs leading-relaxed text-emerald-800">
                  센터 관리자 이메일로 설문 상세 링크를 전송했어요.
                </p>
              )}
              {isCenterSubmission && form.meta.notificationEmailSent === false && (
                <p className="mt-2 text-xs leading-relaxed text-amber-800">
                  설문은 센터에 저장됐지만 관리자 이메일 알림은 전송되지 않았어요.
                </p>
              )}
              {driveSaveState === "error" && reportImageFile && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRetryDriveSave}
                  className="mt-3 h-10 w-full rounded-xl border-orange-200 text-sm font-bold text-primary hover:bg-orange-50"
                >
                  다시 전송하기
                </Button>
              )}
            </div>

            <Button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="mt-8 h-15 w-full max-w-xs gap-2.5 rounded-2xl text-[1.1rem] font-bold shadow-lg shadow-orange-900/20 hover:bg-orange-800"
            >
              <FileText className="size-5" strokeWidth={2.2} />
              결과 문서 보기
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveImage}
              disabled={imageSaving || imageSharing}
              className="mt-3 h-14 w-full max-w-xs gap-2.5 rounded-2xl border-orange-200 bg-white/75 text-base font-bold text-primary shadow-sm hover:bg-orange-50"
            >
              <ImageDown className="size-5" strokeWidth={2.2} />
              {imageSaving ? "이미지 저장 중..." : "결과지 이미지로 저장"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleShareImage}
              disabled={
                imageSaving ||
                imageSharing ||
                imagePreparing ||
                imagePrepareError ||
                !reportImageFile
              }
              className="mt-3 h-14 w-full max-w-xs gap-2.5 rounded-2xl border-orange-200 bg-white/75 text-base font-bold text-primary shadow-sm hover:bg-orange-50"
            >
              <Share2 className="size-5" strokeWidth={2.2} />
              {imagePreparing
                ? "이미지 공유 준비 중..."
                : imageSharing
                  ? "이미지 공유 중..."
                  : "결과지 이미지 공유하기"}
            </Button>
            <p
              role="status"
              aria-live="polite"
              className="mt-3 min-h-5 text-xs leading-relaxed text-red-600"
            >
              {shareError
                ? "이 브라우저에서는 이미지 공유를 지원하지 않아요. 이미지 저장을 이용해주세요."
                : imagePrepareError
                  ? "이미지 공유 준비에 실패했어요. 이미지 저장을 이용해주세요."
                : imageError
                  ? "이미지 저장에 실패했어요. 결과 문서 보기에서 PDF 저장을 이용해주세요."
                  : ""}
            </p>
          </div>
        </div>

        {/* 하단 고정 - 새 작성(초기화) */}
        <div className="fixed inset-x-0 bottom-0 bg-linear-to-t from-rose-50 to-transparent">
          <div className="mx-auto w-full max-w-md px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="ghost"
              onClick={handleReset}
              disabled={
                driveSaveState === "preparing" || driveSaveState === "saving"
              }
              className="h-12 w-full gap-2 rounded-2xl text-base font-semibold text-zinc-500 hover:bg-white/60 hover:text-zinc-700"
            >
              <RotateCcw className="size-4" strokeWidth={2.2} />
              처음으로 (새 작성)
            </Button>
          </div>
        </div>
      </main>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 h-0 w-0 overflow-hidden print:hidden"
      >
        <div ref={imageSourceRef} className="w-[800px] bg-white p-6">
          <PrintableForm form={form} />
        </div>
      </div>

      {previewOpen && (
        <PdfPreviewOverlay form={form} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  );
}
