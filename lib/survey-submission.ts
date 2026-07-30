import "server-only";

import type { ConsultationForm, DomainKey, YesNo } from "@/lib/consultation-form";
import {
  SECTION_02_QUESTIONS,
  SECTION_03_QUESTIONS,
  SECTION_04_QUESTIONS,
  getSelectedDomains,
} from "@/lib/questions";

type SubmissionPayload = ConsultationForm & {
  calculatedAge: { years: number; months: number };
};

function isYesNo(value: unknown): value is YesNo {
  return value === "yes" || value === "no";
}

function hasAnswers(
  answers: Record<string, YesNo>,
  ids: readonly string[],
) {
  return ids.every((id) => isYesNo(answers[id]));
}

function calculateAge(birthDate: string): { years: number; months: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const birth = new Date(`${birthDate}T00:00:00.000Z`);
  const now = new Date();
  if (Number.isNaN(birth.getTime()) || birth > now) return null;

  let years = now.getUTCFullYear() - birth.getUTCFullYear();
  let months = now.getUTCMonth() - birth.getUTCMonth();
  if (now.getUTCDate() < birth.getUTCDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return years >= 0 ? { years, months } : null;
}

function selectedDetailAnswersAreValid(form: ConsultationForm) {
  const selectedDomains = getSelectedDomains(form.section03);
  return selectedDomains.every((domain: DomainKey) =>
    hasAnswers(
      form.section04[domain] ?? {},
      SECTION_04_QUESTIONS[domain].map((question) => question.id),
    ),
  );
}

/** 서버 경계에서 설문 전체를 검증하고, 저장할 불변 제출 원문을 만든다. */
export function validateSurveySubmission(value: unknown): SubmissionPayload | null {
  if (!value || typeof value !== "object") return null;
  const form = value as ConsultationForm;
  const info = form.basicInfo;

  if (
    !info ||
    typeof info.childName !== "string" ||
    !info.childName.trim() ||
    typeof info.guardianName !== "string" ||
    !info.guardianName.trim() ||
    !/^01\d-\d{3,4}-\d{4}$/.test(info.guardianPhone) ||
    (info.gender !== "male" && info.gender !== "female") ||
    !info.birthDate
  ) {
    return null;
  }

  const calculatedAge = calculateAge(info.birthDate);
  if (!calculatedAge || !form.meta?.submissionId || !form.meta.startedAt) return null;
  if (
    !hasAnswers(form.section02 ?? {}, SECTION_02_QUESTIONS.map((question) => question.id)) ||
    !hasAnswers(form.section03 ?? {}, SECTION_03_QUESTIONS.map((question) => question.id)) ||
    !selectedDetailAnswersAreValid(form)
  ) {
    return null;
  }

  return { ...form, calculatedAge };
}
