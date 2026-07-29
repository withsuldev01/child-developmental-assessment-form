import { NextResponse } from "next/server";

import {
  appendConsultationRecord,
  type ConsultationRecord,
  GoogleDriveConfigurationError,
  sendSubmissionNotification,
  uploadReportImage,
} from "@/lib/google-drive";

export const runtime = "nodejs";

const MAX_REPORT_IMAGE_BYTES = 8 * 1024 * 1024;
const SUBMISSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

type GoogleWorkspaceOperation =
  | "drive-upload"
  | "sheets-append"
  | "gmail-send";

function getGoogleApiErrorDetails(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { code: "unknown", reason: "unknown", message: "unknown" };
  }

  const errorWithDetails = error as {
    code?: unknown;
    response?: {
      status?: unknown;
      data?: {
        error?: {
          errors?: Array<{ reason?: unknown }>;
          message?: unknown;
        };
      };
    };
  };
  const apiError = errorWithDetails.response?.data?.error;

  return {
    code: String(errorWithDetails.response?.status ?? errorWithDetails.code ?? "unknown"),
    reason: String(apiError?.errors?.[0]?.reason ?? "unknown"),
    message: String(apiError?.message ?? "unknown"),
  };
}

function logGoogleWorkspaceError(
  operation: GoogleWorkspaceOperation,
  error: unknown,
) {
  const details = getGoogleApiErrorDetails(error);

  // 설문 원문이나 개인정보는 포함하지 않고, Workspace API의 진단 정보만 남긴다.
  console.error(`[reports] Google Workspace ${operation} failed`, details);
}

function parseRecord(value: FormDataEntryValue | null): ConsultationRecord | null {
  if (typeof value !== "string") return null;

  try {
    const parsed = JSON.parse(value) as Partial<ConsultationRecord>;
    if (
      typeof parsed.submissionId !== "string" ||
      typeof parsed.completedAt !== "string" ||
      Number.isNaN(new Date(parsed.completedAt).getTime()) ||
      typeof parsed.childName !== "string" ||
      typeof parsed.guardianName !== "string" ||
      typeof parsed.guardianPhone !== "string" ||
      !parsed.childName.trim() ||
      !parsed.guardianName.trim() ||
      !parsed.guardianPhone.trim()
    ) {
      return null;
    }

    return {
      submissionId: parsed.submissionId,
      completedAt: parsed.completedAt,
      childName: parsed.childName.trim().slice(0, 100),
      guardianName: parsed.guardianName.trim().slice(0, 100),
      guardianPhone: parsed.guardianPhone.trim().slice(0, 30),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    return errorResponse("이미지 업로드 형식이 올바르지 않습니다.", 415);
  }

  try {
    const formData = await request.formData();
    const image = formData.get("image");
    const submissionId = formData.get("submissionId");
    const record = parseRecord(formData.get("record"));

    if (!image || typeof image === "string") {
      return errorResponse("결과지 이미지가 없습니다.", 400);
    }
    if (image.type !== "image/png") {
      return errorResponse("PNG 결과지만 저장할 수 있습니다.", 415);
    }
    if (image.size === 0 || image.size > MAX_REPORT_IMAGE_BYTES) {
      return errorResponse("결과지 이미지 크기가 허용 범위를 벗어났습니다.", 413);
    }
    if (
      typeof submissionId !== "string" ||
      !SUBMISSION_ID_RE.test(submissionId)
    ) {
      return errorResponse("제출 정보를 확인할 수 없습니다. 다시 시도해주세요.", 400);
    }
    if (!record || record.submissionId !== submissionId) {
      return errorResponse("접수 정보를 확인할 수 없습니다. 다시 시도해주세요.", 400);
    }

    let uploaded;
    try {
      uploaded = await uploadReportImage(
        Buffer.from(await image.arrayBuffer()),
        record,
      );
    } catch (error) {
      if (error instanceof GoogleDriveConfigurationError) throw error;
      logGoogleWorkspaceError("drive-upload", error);
      return errorResponse(
        "결과지 이미지를 관리자에게 전송하지 못했어요. 잠시 후 다시 시도해주세요.",
        502,
      );
    }

    try {
      const savedRecord = await appendConsultationRecord(record, uploaded.fileId);

      if (!uploaded.notificationSent) {
        try {
          await sendSubmissionNotification({
            record,
            driveFileId: uploaded.fileId,
            receptionNumber: savedRecord.receptionNumber,
          });
        } catch (error) {
          if (error instanceof GoogleDriveConfigurationError) throw error;
          logGoogleWorkspaceError("gmail-send", error);
          return errorResponse(
            "결과지와 접수대장은 저장되었지만 알림 이메일을 보내지 못했어요. 다시 전송해주세요.",
            502,
          );
        }
      }
    } catch (error) {
      if (error instanceof GoogleDriveConfigurationError) throw error;
      logGoogleWorkspaceError("sheets-append", error);
      return errorResponse(
        "결과지는 저장되었지만 접수대장 기록에 실패했어요. 관리자에게 확인해주세요.",
        502,
      );
    }

    return NextResponse.json({ fileId: uploaded.fileId });
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) {
      console.error("[reports] Google Drive configuration error", error.message);
      return errorResponse("센터 저장 기능이 아직 설정되지 않았습니다.", 503);
    }

    console.error("[reports] Unexpected report request error");
    return errorResponse("관리자에게 전송하지 못했어요. 잠시 후 다시 시도해주세요.", 502);
  }
}
