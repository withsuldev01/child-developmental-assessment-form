"use client";

import * as React from "react";
import { FileText } from "lucide-react";

import { PdfPreviewOverlay } from "@/components/pdf-preview-overlay";
import { Button } from "@/components/ui/button";
import type { ConsultationForm } from "@/lib/consultation-form";

/** 관리자 응답 상세에서 저장된 원문을 PDF 미리보기·인쇄로 제공한다. */
export function ResponsePdfActions({ form }: { form: ConsultationForm }) {
  const [previewOpen, setPreviewOpen] = React.useState(false);

  return (
    <>
      <Button type="button" onClick={() => setPreviewOpen(true)} className="rounded-xl">
        <FileText className="size-4" /> PDF 저장 · 인쇄
      </Button>
      {previewOpen && (
        <PdfPreviewOverlay form={form} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  );
}
