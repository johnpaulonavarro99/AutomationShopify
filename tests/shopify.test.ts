import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import {
  createAdminSessionToken,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "../src/lib/auth.ts";
import {
  buildLicenseEmailHtml,
  buildLicenseEmailText,
} from "../src/lib/email.ts";
import {
  extractWindowsLicenseQuantity,
  resolveOrderEmail,
  verifyShopifyHmac,
} from "../src/lib/shopify.ts";

describe("verifyShopifyHmac", () => {
  const secret = "shpss_test_secret_12345";
  const payload = JSON.stringify({
    id: 987654321,
    name: "#1042",
    email: "buyer@example.com",
  });

  it("accepts a valid Shopify HMAC-SHA256 base64 signature", () => {
    const validHmac = crypto
      .createHmac("sha256", secret)
      .update(payload, "utf8")
      .digest("base64");

    assert.equal(verifyShopifyHmac(payload, validHmac, secret), true);
  });

  it("rejects a tampered payload", () => {
    const validHmac = crypto
      .createHmac("sha256", secret)
      .update(payload, "utf8")
      .digest("base64");

    assert.equal(verifyShopifyHmac(`${payload} `, validHmac, secret), false);
  });

  it("rejects an invalid signature or missing header/secret", () => {
    assert.equal(verifyShopifyHmac(payload, "invalid-hmac", secret), false);
    assert.equal(verifyShopifyHmac(payload, null, secret), false);
    assert.equal(verifyShopifyHmac(payload, "abc", ""), false);
  });
});

describe("extractWindowsLicenseQuantity", () => {
  it("matches case-insensitively and sums quantities across matching line items", () => {
    const qty = extractWindowsLicenseQuantity({
      line_items: [
        { title: "windows 10 pro oem license - Digital Delivery", quantity: 2 },
        { title: "USB Flash Drive", quantity: 5 },
        { title: "WINDOWS 10 PRO OEM LICENSE (Bulk)", quantity: 1 },
      ],
    });
    assert.equal(qty, 3);
  });

  it("returns 0 when no matching items exist", () => {
    const qty = extractWindowsLicenseQuantity({
      line_items: [{ title: "Office 365 Subscription", quantity: 2 }],
    });
    assert.equal(qty, 0);
  });
});

describe("resolveOrderEmail", () => {
  it("falls back cleanly from email to contact_email to customer.email", () => {
    assert.equal(resolveOrderEmail({ email: "a@example.com" }), "a@example.com");
    assert.equal(
      resolveOrderEmail({ email: "", contact_email: "b@example.com" }),
      "b@example.com"
    );
    assert.equal(
      resolveOrderEmail({ customer: { email: "c@example.com" } }),
      "c@example.com"
    );
    assert.equal(resolveOrderEmail({}), null);
  });
});

describe("license email templates", () => {
  it("renders order name, all keys, activation instructions, and escapes HTML", () => {
    const html = buildLicenseEmailHtml({
      orderName: "#1099 <script>",
      licenseKeys: ["AAAAA-BBBBB-CCCCC-DDDDD-EEEEE", "11111-22222-33333-44444-55555"],
    });
    assert.ok(html.includes("#1099 &lt;script&gt;"));
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("AAAAA-BBBBB-CCCCC-DDDDD-EEEEE"));
    assert.ok(html.includes("11111-22222-33333-44444-55555"));
    assert.ok(html.includes("Windows 10 / 11 Activation Instructions"));

    const text = buildLicenseEmailText({
      orderName: "#1099",
      licenseKeys: ["AAAAA-BBBBB-CCCCC-DDDDD-EEEEE"],
    });
    assert.ok(text.includes("#1099"));
    assert.ok(text.includes("AAAAA-BBBBB-CCCCC-DDDDD-EEEEE"));
  });
});

describe("admin auth helpers", () => {
  it("verifies passwords and session tokens safely", () => {
    const previous = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD = "super-secret-password";
    try {
      assert.equal(verifyAdminPassword("super-secret-password"), true);
      assert.equal(verifyAdminPassword("wrong-password"), false);
      assert.equal(verifyAdminPassword(""), false);

      const token = createAdminSessionToken();
      assert.equal(verifyAdminSessionToken(token), true);
      assert.equal(verifyAdminSessionToken("bad-token"), false);
    } finally {
      if (previous === undefined) {
        delete process.env.ADMIN_PASSWORD;
      } else {
        process.env.ADMIN_PASSWORD = previous;
      }
    }
  });
});
