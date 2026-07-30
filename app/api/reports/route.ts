import { NextResponse } from "next/server";

import {
  appendConsultationRecord,
  type ConsultationRecord,
  GoogleDriveConfigurationError,
  sendSubmissionNotification,
  uploadReportImage,
} from "@/lib/google-drive";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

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

type CenterNotificationTarget = {
  recipient: string;
  responseId: string;
  centerName: string;
  record: ConsultationRecord;
};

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

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    return errorResponse("이미지 업로드 형식이 올바르지 않습니다.", 415);
  }

  try {
    const formData = await request.formData();
    const image = formData.get("image");
    const submissionId = formData.get("submissionId");
    const publicFormToken = formData.get("publicFormToken");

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
    if (typeof publicFormToken !== "string") {
      return errorResponse("센터 설문으로 제출된 결과지만 저장할 수 있습니다.", 403);
    }
    const centerTarget = await getCenterNotificationTarget(publicFormToken, submissionId);
    if (!centerTarget) {
      return errorResponse("센터 설문 정보를 확인할 수 없습니다. 다시 제출해주세요.", 403);
    }
    // 파일명·접수대장·알림에는 클라이언트 요청이 아니라 이미 저장된 설문 원문만 쓴다.
    const storageRecord = centerTarget.record;

    let uploaded;
    try {
      uploaded = await uploadReportImage(
        Buffer.from(await image.arrayBuffer()),
        storageRecord,
      );
    } catch (error) {
      if (error instanceof GoogleDriveConfigurationError) throw error;
      logGoogleWorkspaceError("drive-upload", error);
      return errorResponse(
        "결과지 이미지를 관리자에게 전송하지 못했어요. 잠시 후 다시 시도해주세요.",
        502,
      );
    }

    const supabase = createSupabaseServiceClient();
    const { error: metadataError } = await supabase
      .from("survey_responses")
      .update({ report_file_id: uploaded.fileId, report_file_name: uploaded.fileName })
      .eq("id", centerTarget.responseId);
    if (metadataError) {
      console.error("[reports] response file metadata update failed", { code: metadataError.code });
    }

    try {
      const savedRecord = await appendConsultationRecord(storageRecord, uploaded.fileId);

      if (!uploaded.notificationSent) {
        try {
          await sendSubmissionNotification({
            record: storageRecord,
            driveFileId: uploaded.fileId,
            receptionNumber: savedRecord.receptionNumber,
            recipient: centerTarget?.recipient,
            responseUrl: centerTarget
              ? `${getRequestOrigin(request)}/admin/responses/${centerTarget.responseId}`
              : undefined,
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

    return NextResponse.json({ fileId: uploaded.fileId, notificationEmailSent: true });
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) {
      console.error("[reports] Google Drive configuration error", error.message);
      return errorResponse("센터 저장 기능이 아직 설정되지 않았습니다.", 503);
    }

    console.error("[reports] Unexpected report request error");
    return errorResponse("관리자에게 전송하지 못했어요. 잠시 후 다시 시도해주세요.", 502);
  }
}

async function getCenterNotificationTarget(
  publicFormToken: string,
  submissionId: string,
): Promise<CenterNotificationTarget | null> {
  if (!/^[a-zA-Z0-9]{24,128}$/.test(publicFormToken)) return null;

  const supabase = createSupabaseServiceClient();
  const { data: center, error: centerError } = await supabase
    .from("centers")
    .select("id, name, admin_email")
    .eq("public_form_token", publicFormToken)
    .eq("public_form_status", "active")
    .eq("account_status", "active")
    .maybeSingle();
  if (centerError || !center?.admin_email) return null;

  const { data: response, error: responseError } = await supabase
    .from("survey_responses")
    .select("id, payload, submitted_at")
    .eq("center_id", center.id)
    .eq("submission_id", submissionId)
    .maybeSingle();
  if (responseError || !response) return null;
  const payload = response.payload as {
    basicInfo?: { childName?: unknown; guardianName?: unknown; guardianPhone?: unknown };
    meta?: { completedAt?: unknown };
  };
  const childName = typeof payload.basicInfo?.childName === "string" ? payload.basicInfo.childName.trim() : "";
  const guardianName = typeof payload.basicInfo?.guardianName === "string" ? payload.basicInfo.guardianName.trim() : "";
  const guardianPhone = typeof payload.basicInfo?.guardianPhone === "string" ? payload.basicInfo.guardianPhone.trim() : "";
  const completedAt = typeof payload.meta?.completedAt === "string" && !Number.isNaN(new Date(payload.meta.completedAt).getTime())
    ? payload.meta.completedAt
    : response.submitted_at;
  if (!childName || !guardianName || !guardianPhone) return null;

  return {
    recipient: center.admin_email,
    responseId: response.id,
    centerName: center.name,
    record: {
      submissionId,
      completedAt,
      childName: childName.slice(0, 100),
      guardianName: guardianName.slice(0, 100),
      guardianPhone: guardianPhone.slice(0, 30),
      centerName: center.name,
    },
  };
}

function getRequestOrigin(request: Request) {
  const configuredOrigin = process.env.APP_ORIGIN?.trim();
  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // 현재 요청 URL을 사용한다.
    }
  }
  return new URL(request.url).origin;
}
