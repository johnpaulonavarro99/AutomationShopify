import crypto from "crypto";

export const ADMIN_SESSION_COOKIE = "license_admin_session";

function safeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isAdminPasswordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
}

export function verifyAdminPassword(candidate: string | null | undefined): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !candidate) {
    return false;
  }
  return safeCompareStrings(candidate, expected);
}

export function createAdminSessionToken(): string {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) {
    throw new Error("ADMIN_PASSWORD is not configured.");
  }
  return crypto
    .createHmac("sha256", secret)
    .update("shopify-license-admin-session-v1", "utf8")
    .digest("hex");
}

export function verifyAdminSessionToken(token: string | null | undefined): boolean {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !token) {
    return false;
  }
  const expected = createAdminSessionToken();
  return safeCompareStrings(token, expected);
}
