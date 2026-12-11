import crypto from "crypto";

export const WINDOWS_LICENSE_TITLE_MATCH = "Windows 10 Pro OEM License";

export interface ShopifyLineItem {
  id?: number | string;
  title?: string | null;
  name?: string | null;
  quantity?: number | string | null;
}

export interface ShopifyOrderPayload {
  id?: number | string;
  name?: string | null;
  email?: string | null;
  contact_email?: string | null;
  customer?: {
    email?: string | null;
    first_name?: string | null;
    last_name?: string | null;
  } | null;
  line_items?: ShopifyLineItem[] | null;
}

/**
 * Verifies Shopify's X-Shopify-Hmac-Sha256 header against the raw request body
 * using HMAC-SHA256 (base64) and a timing-safe comparison.
 */
export function verifyShopifyHmac(
  rawBody: string,
  hmacHeader: string | null,
  secret: string | undefined
): boolean {
  if (!hmacHeader || !secret) {
    return false;
  }

  const computedDigest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const computedBuffer = Buffer.from(computedDigest, "utf8");
  const headerBuffer = Buffer.from(hmacHeader.trim(), "utf8");

  if (computedBuffer.length !== headerBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuffer, headerBuffer);
}

/**
 * Returns the total quantity of line items whose title includes
 * "Windows 10 Pro OEM License" (case-insensitive).
 */
export function extractWindowsLicenseQuantity(order: ShopifyOrderPayload): number {
  if (!Array.isArray(order.line_items)) {
    return 0;
  }

  const needle = WINDOWS_LICENSE_TITLE_MATCH.toLowerCase();

  return order.line_items.reduce((total, item) => {
    const title = typeof item?.title === "string" ? item.title : "";
    if (!title.toLowerCase().includes(needle)) {
      return total;
    }

    const qty = Number(item.quantity ?? 0);
    if (!Number.isFinite(qty) || qty <= 0) {
      return total;
    }

    return total + Math.floor(qty);
  }, 0);
}

export function resolveOrderEmail(order: ShopifyOrderPayload): string | null {
  const candidates = [order.email, order.contact_email, order.customer?.email];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return null;
}
