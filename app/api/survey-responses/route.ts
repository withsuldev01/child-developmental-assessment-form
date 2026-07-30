import { NextResponse } from "next/server";

import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { validateSurveySubmission } from "@/lib/survey-submission";

export const runtime = "nodejs";

type RequestBody = {
  publicFormToken?: unknown;
  form?: unknown;
};

export async function POST(request: Request) {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ message: "제출 내용을 읽을 수 없어요." }, { status: 400 });
  }

  const token = typeof body.publicFormToken === "string" ? body.publicFormToken : "";
  const form = validateSurveySubmission(body.form);
  if (!/^[a-zA-Z0-9]{24,128}$/.test(token) || !form) {
    return NextResponse.json({ message: "입력 내용을 다시 확인해주세요." }, { status: 400 });
  }

  try {
    const supabase = createSupabaseServiceClient();
    const { data: center, error: centerError } = await supabase
      .from("centers")
      .select("id")
      .eq("public_form_token", token)
      .eq("public_form_status", "active")
      .eq("account_status", "active")
      .maybeSingle();

    if (centerError || !center) {
      return NextResponse.json(
        { message: "이 설문 링크는 더 이상 사용할 수 없어요. 센터에 문의해주세요." },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("survey_responses")
      .insert({
        center_id: center.id,
        submission_id: form.meta.submissionId,
        payload: form,
        form_version: `v${form.meta.version}`,
        started_at: form.meta.startedAt,
      });

    if (error?.code === "23505") {
      // 동일 submission_id의 네트워크 재시도는 이미 저장된 성공으로 취급한다.
      return NextResponse.json({ idempotent: true, notificationEmailSent: null }, { status: 200 });
    }
    if (error?.code === "42703") {
      console.error("[survey-responses] database migration is missing", { code: error.code });
      return NextResponse.json(
        { message: "설문 저장 설정이 아직 완료되지 않았어요. 센터 관리자에게 문의해주세요." },
        { status: 503 },
      );
    }
    if (error) {
      console.error("[survey-responses] insert failed", { code: error.code });
      return NextResponse.json(
        { message: "설문을 저장하지 못했어요. 잠시 후 다시 시도해주세요." },
        { status: 500 },
      );
    }

    // 결과 이미지·Drive·Sheets 저장이 끝난 뒤 /api/reports에서 한 번만 메일을
    // 발송한다. 제출 원본은 우선 저장해 네트워크 재시도에도 유실되지 않게 한다.
    return NextResponse.json({ idempotent: false, notificationEmailSent: null }, { status: 201 });
  } catch (error) {
    console.error("[survey-responses] unexpected failure", {
      name: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { message: "설문을 저장하지 못했어요. 잠시 후 다시 시도해주세요." },
      { status: 500 },
    );
  }
}
