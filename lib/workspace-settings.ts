import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { google } from "googleapis";

import { createSupabaseServiceClient } from "@/lib/supabase/service";

export class WorkspaceConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceConfigurationError";
  }
}

export type WorkspaceSettings = {
  driveFolderId: string;
  spreadsheetId: string;
  refreshToken: string;
  accountEmail: string | null;
};

type StoredSettings = {
  google_drive_folder_id: string | null;
  google_sheets_spreadsheet_id: string | null;
  oauth_refresh_token_ciphertext: string | null;
  oauth_account_email: string | null;
};

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new WorkspaceConfigurationError(`${name} 환경변수가 설정되지 않았습니다.`);
  return value;
}

function getEncryptionKey() {
  const encoded = requiredEnv("WORKSPACE_TOKEN_ENCRYPTION_KEY");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new WorkspaceConfigurationError("WORKSPACE_TOKEN_ENCRYPTION_KEY는 32바이트 base64 값이어야 합니다.");
  }
  return key;
}

function encryptToken(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

function decryptToken(value: string) {
  const [ivValue, tagValue, encryptedValue] = value.split(".");
  if (!ivValue || !tagValue || !encryptedValue) {
    throw new WorkspaceConfigurationError("저장된 Google 인증 정보를 읽을 수 없습니다. 다시 연결해주세요.");
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new WorkspaceConfigurationError("저장된 Google 인증 정보를 읽을 수 없습니다. 다시 연결해주세요.");
  }
}

async function readStoredSettings(): Promise<StoredSettings | null> {
  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("workspace_settings")
    .select("google_drive_folder_id, google_sheets_spreadsheet_id, oauth_refresh_token_ciphertext, oauth_account_email")
    .eq("id", true)
    .maybeSingle();
  if (error) {
    // 마이그레이션 전 환경에서는 기존 환경변수 설정을 계속 사용한다.
    if (error.code === "42P01") return null;
    throw new WorkspaceConfigurationError("공용 Workspace 설정을 불러오지 못했습니다.");
  }
  return data as StoredSettings | null;
}

/** DB 설정이 있으면 우선하고, 최초 전환 전에는 기존 환경변수를 사용한다. */
export async function getWorkspaceSettings(): Promise<WorkspaceSettings> {
  const stored = await readStoredSettings();
  const driveFolderId = stored?.google_drive_folder_id?.trim() || process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || "";
  const spreadsheetId = stored?.google_sheets_spreadsheet_id?.trim() || process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || "";
  const refreshToken = getRefreshToken(stored);

  if (!driveFolderId || !spreadsheetId || !refreshToken) {
    throw new WorkspaceConfigurationError("공용 Google Workspace 설정이 아직 완료되지 않았습니다.");
  }
  return { driveFolderId, spreadsheetId, refreshToken, accountEmail: stored?.oauth_account_email ?? null };
}

function getRefreshToken(stored: StoredSettings | null) {
  return stored?.oauth_refresh_token_ciphertext
    ? decryptToken(stored.oauth_refresh_token_ciphertext)
    : process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim() || "";
}

async function getWorkspaceRefreshToken() {
  const token = getRefreshToken(await readStoredSettings());
  if (!token) throw new WorkspaceConfigurationError("먼저 Google Workspace 계정을 연결해주세요.");
  return token;
}

export async function getWorkspaceSettingsSummary() {
  const stored = await readStoredSettings();
  return {
    driveFolderId: stored?.google_drive_folder_id?.trim() || process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || "",
    spreadsheetId: stored?.google_sheets_spreadsheet_id?.trim() || process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || "",
    accountEmail: stored?.oauth_account_email ?? null,
    hasDatabaseOAuth: Boolean(stored?.oauth_refresh_token_ciphertext),
    hasLegacyOAuth: Boolean(process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim()),
  };
}

export function getGoogleOAuthClient(redirectUri?: string) {
  return new google.auth.OAuth2(
    requiredEnv("GOOGLE_OAUTH_CLIENT_ID"),
    requiredEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
    redirectUri,
  );
}

export async function createAuthorizedGoogleClient(settings?: WorkspaceSettings) {
  const resolved = settings ?? await getWorkspaceSettings();
  const client = getGoogleOAuthClient();
  client.setCredentials({ refresh_token: resolved.refreshToken });
  return client;
}

export function parseGoogleDriveFolderId(value: string) {
  const trimmed = value.trim();
  const fromUrl = trimmed.match(/drive\.google\.com\/drive\/folders\/([a-zA-Z0-9_-]+)/)?.[1];
  const id = fromUrl ?? trimmed;
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) throw new WorkspaceConfigurationError("Google Drive 폴더 URL 또는 ID를 확인해주세요.");
  return id;
}

export function parseGoogleSpreadsheetId(value: string) {
  const trimmed = value.trim();
  const fromUrl = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)?.[1];
  const id = fromUrl ?? trimmed;
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) throw new WorkspaceConfigurationError("Google Sheets URL 또는 ID를 확인해주세요.");
  return id;
}

export async function verifyWorkspaceAccess({ driveFolderId, spreadsheetId, refreshToken }: Pick<WorkspaceSettings, "driveFolderId" | "spreadsheetId" | "refreshToken">) {
  const client = await createAuthorizedGoogleClient({ driveFolderId, spreadsheetId, refreshToken, accountEmail: null });
  const drive = google.drive({ version: "v3", auth: client });
  const sheets = google.sheets({ version: "v4", auth: client });
  await Promise.all([
    drive.files.get({ fileId: driveFolderId, fields: "id,name,mimeType", supportsAllDrives: true }),
    sheets.spreadsheets.get({ spreadsheetId, fields: "spreadsheetId,properties.title" }),
  ]);
}

export async function saveWorkspaceDestinations({ driveFolderId, spreadsheetId, updatedBy }: { driveFolderId: string; spreadsheetId: string; updatedBy: string }) {
  await verifyWorkspaceAccess({ driveFolderId, spreadsheetId, refreshToken: await getWorkspaceRefreshToken() });
  const service = createSupabaseServiceClient();
  const { error } = await service.from("workspace_settings").upsert({
    id: true,
    google_drive_folder_id: driveFolderId,
    google_sheets_spreadsheet_id: spreadsheetId,
    updated_by: updatedBy,
  });
  if (error) throw new WorkspaceConfigurationError("공용 저장 위치를 저장하지 못했습니다.");
}

export async function saveWorkspaceOAuth({ refreshToken, accountEmail, updatedBy }: { refreshToken: string; accountEmail: string; updatedBy: string }) {
  if (!accountEmail.toLowerCase().endsWith("@with-slv.com")) {
    throw new WorkspaceConfigurationError("@with-slv.com 계정으로만 Google Workspace를 연결할 수 있습니다.");
  }
  const service = createSupabaseServiceClient();
  const { error } = await service.from("workspace_settings").upsert({
    id: true,
    oauth_refresh_token_ciphertext: encryptToken(refreshToken),
    oauth_account_email: accountEmail.toLowerCase(),
    updated_by: updatedBy,
  });
  if (error) throw new WorkspaceConfigurationError("Google 인증 정보를 저장하지 못했습니다.");
}
