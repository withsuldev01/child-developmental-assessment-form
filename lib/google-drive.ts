import { Readable } from "node:stream";

import { google } from "googleapis";

export class GoogleDriveConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleDriveConfigurationError";
  }
}

type UploadedReport = {
  fileId: string;
  fileName: string;
  notificationSent: boolean;
};

export type ConsultationRecord = {
  submissionId: string;
  completedAt: string;
  childName: string;
  guardianName: string;
  guardianPhone: string;
};

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new GoogleDriveConfigurationError(`${name} 환경변수가 설정되지 않았습니다.`);
  }
  return value;
}

function createOAuthClient() {
  const auth = new google.auth.OAuth2(
    requireEnv("GOOGLE_OAUTH_CLIENT_ID"),
    requireEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
  );
  auth.setCredentials({
    refresh_token: requireEnv("GOOGLE_OAUTH_REFRESH_TOKEN"),
  });

  return auth;
}

function createDriveClient() {
  return google.drive({ version: "v3", auth: createOAuthClient() });
}

function createSheetsClient() {
  return google.sheets({ version: "v4", auth: createOAuthClient() });
}

function createGmailClient() {
  return google.gmail({ version: "v1", auth: createOAuthClient() });
}

function buildReportFileName(record: ConsultationRecord): string {
  const dateParts = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Seoul",
  }).formatToParts(new Date(record.completedAt));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((item) => item.type === type)?.value;
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  const time = `${part("hour")}-${part("minute")}-${part("second")}`;
  const childName = record.childName
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

  return `${date}_${time}_${childName || "이름없음"}_초기 상담 체크리스트.png`;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/**
 * 제출 ID를 Drive의 appProperties에 남겨, 새로고침·재시도에도 같은 결과지를
 * 중복 생성하지 않는다. 이 함수는 서버 Route Handler에서만 호출해야 한다.
 */
export async function uploadReportImage(
  image: Buffer,
  record: ConsultationRecord,
): Promise<UploadedReport> {
  const folderId = requireEnv("GOOGLE_DRIVE_FOLDER_ID");
  const drive = createDriveClient();
  const safeSubmissionId = escapeDriveQueryValue(record.submissionId);

  const existing = await drive.files.list({
    q: `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false and appProperties has { key='submissionId' and value='${safeSubmissionId}' }`,
    fields: "files(id,name,appProperties)",
    spaces: "drive",
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
  });
  const existingFile = existing.data.files?.[0];
  if (existingFile?.id && existingFile.name) {
    return {
      fileId: existingFile.id,
      fileName: existingFile.name,
      notificationSent:
        existingFile.appProperties?.emailNotificationSent === "true",
    };
  }

  const fileName = buildReportFileName(record);
  const created = await drive.files.create({
    requestBody: {
      name: fileName,
      mimeType: "image/png",
      parents: [folderId],
      appProperties: { submissionId: record.submissionId },
    },
    media: {
      mimeType: "image/png",
      body: Readable.from(image),
    },
    fields: "id,name",
    supportsAllDrives: true,
  });

  if (!created.data.id || !created.data.name) {
    throw new Error("Google Drive가 업로드된 파일 정보를 반환하지 않았습니다.");
  }

  return {
    fileId: created.data.id,
    fileName: created.data.name,
    notificationSent: false,
  };
}

async function markEmailNotificationSent(
  fileId: string,
  submissionId: string,
): Promise<void> {
  const drive = createDriveClient();
  await drive.files.update({
    fileId,
    requestBody: {
      appProperties: {
        submissionId,
        emailNotificationSent: "true",
      },
    },
    supportsAllDrives: true,
  });
}

function getNotificationEmail(): string {
  const email = requireEnv("NOTIFICATION_EMAIL");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new GoogleDriveConfigurationError(
      "NOTIFICATION_EMAIL에 올바른 이메일 주소를 설정해야 합니다.",
    );
  }
  return email;
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value).toString("base64")}?=`;
}

/** 저장과 접수대장 기록이 끝난 결과에 대해서만 관리자에게 알림을 보낸다. */
export async function sendSubmissionNotification({
  record,
  driveFileId,
  receptionNumber,
}: {
  record: ConsultationRecord;
  driveFileId: string;
  receptionNumber: string;
}): Promise<void> {
  const recipient = getNotificationEmail();
  const reportLink = `https://drive.google.com/file/d/${driveFileId}/view`;
  const subject = `[초기 상담 체크리스트] 접수 #${receptionNumber}`;
  const body = [
    "새 초기 상담 체크리스트가 접수되었습니다.",
    "",
    `접수번호: ${receptionNumber}`,
    `아동 이름: ${record.childName}`,
    `작성 완료 시각: ${formatCompletedAt(record.completedAt)}`,
    `결과지 보기: ${reportLink}`,
  ].join("\r\n");
  const raw = Buffer.from(
    [
      `To: ${recipient}`,
      `Subject: ${encodeMimeHeader(subject)}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      body,
    ].join("\r\n"),
  ).toString("base64url");

  await createGmailClient().users.messages.send({
    userId: "me",
    requestBody: { raw },
  });
  await markEmailNotificationSent(driveFileId, record.submissionId);
}

function getSheetRange(sheetName: string, range: string): string {
  return `'${sheetName.replace(/'/g, "''")}'!${range}`;
}

type FirstSheet = {
  id: number;
  name: string;
};

async function getFirstSheet(
  sheets: ReturnType<typeof createSheetsClient>,
  spreadsheetId: string,
): Promise<FirstSheet> {
  const spreadsheet = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties(sheetId,title,index)",
  });
  const sheetList = spreadsheet.data.sheets ?? [];
  const firstSheet = sheetList.reduce<(typeof sheetList)[number] | undefined>(
    (earliestSheet, sheet) => {
      if (!earliestSheet) return sheet;

      const earliestIndex =
        earliestSheet.properties?.index ?? Number.MAX_SAFE_INTEGER;
      const currentIndex = sheet.properties?.index ?? Number.MAX_SAFE_INTEGER;
      return currentIndex < earliestIndex ? sheet : earliestSheet;
    },
    undefined,
  );
  const sheetName = firstSheet?.properties?.title;
  const sheetId = firstSheet?.properties?.sheetId;

  if (!sheetName || typeof sheetId !== "number") {
    throw new Error("Google Sheets에서 기록할 탭을 찾을 수 없습니다.");
  }

  return { id: sheetId, name: sheetName };
}

function formatCompletedAt(value: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}

/**
 * 접수대장에는 상담 목록을 확인하는 데 필요한 최소 정보와 결과지 링크만 남긴다.
 * A열에는 관리자가 보기 쉬운 숫자 접수번호를, 숨긴 G열에는 중복 방지용 제출 ID를 남긴다.
 */
export async function appendConsultationRecord(
  record: ConsultationRecord,
  driveFileId: string,
): Promise<{ receptionNumber: string }> {
  const spreadsheetId = requireEnv("GOOGLE_SHEETS_SPREADSHEET_ID");
  const sheets = createSheetsClient();
  // 스프레드시트 ID만 설정하면 되도록 첫 번째 탭에 기록한다.
  const firstSheet = await getFirstSheet(sheets, spreadsheetId);
  const sheetName = firstSheet.name;
  const recordsRange = getSheetRange(sheetName, "A2:G");

  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: recordsRange,
  });
  const existingRows = existing.data.values ?? [];
  const existingRow = existingRows.find((row) =>
    row.includes(record.submissionId),
  );
  if (existingRow) {
    return { receptionNumber: existingRow[0] ?? "기존 접수" };
  }
  const nextReceptionNumber =
    existingRows.reduce((largest, row) => {
      const value = Number(row[0]);
      return Number.isSafeInteger(value) && value > largest ? value : largest;
    }, 0) + 1;

  const headerRange = getSheetRange(sheetName, "A1:G1");
  const header = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: headerRange,
  });
  if (!header.data.values?.[0]?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: headerRange,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            "접수번호",
            "작성 완료 시각",
            "아동 이름",
            "보호자 이름",
            "보호자 연락처",
            "결과지 링크",
            "제출 ID (관리용)",
          ],
        ],
      },
    });
  } else if (header.data.values?.[0]?.[6] !== "제출 ID (관리용)") {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: getSheetRange(sheetName, "G1"),
      valueInputOption: "RAW",
      requestBody: { values: [["제출 ID (관리용)"]] },
    });
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          updateDimensionProperties: {
            range: {
              sheetId: firstSheet.id,
              dimension: "COLUMNS",
              startIndex: 6,
              endIndex: 7,
            },
            properties: { hiddenByUser: true },
            fields: "hiddenByUser",
          },
        },
      ],
    },
  });

  const reportLink = `https://drive.google.com/file/d/${driveFileId}/view`;
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: getSheetRange(sheetName, "A:G"),
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [
        [
          nextReceptionNumber,
          formatCompletedAt(record.completedAt),
          record.childName,
          record.guardianName,
          `'${record.guardianPhone}`,
          reportLink,
          record.submissionId,
        ],
      ],
    },
  });

  return { receptionNumber: String(nextReceptionNumber) };
}
