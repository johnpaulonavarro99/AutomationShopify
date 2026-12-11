import { Resend } from "resend";

export interface SendLicenseEmailParams {
  to: string;
  orderName: string;
  licenseKeys: string[];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildLicenseEmailHtml({
  orderName,
  licenseKeys,
}: Omit<SendLicenseEmailParams, "to">): string {
  const safeOrderName = escapeHtml(orderName);
  const plural = licenseKeys.length > 1;

  const keyItemsHtml = licenseKeys
    .map(
      (key, idx) => `
        <tr>
          <td style="padding: 12px 16px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 16px; font-weight: 600; letter-spacing: 0.06em; color: #0f172a;">
            ${plural ? `<span style="color: #64748b; font-size: 12px; font-weight: 500; display: block; margin-bottom: 4px; letter-spacing: normal;">Key #${idx + 1}</span>` : ""}
            ${escapeHtml(key)}
          </td>
        </tr>
        <tr><td style="height: 8px;"></td></tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Your Windows 10 Pro OEM License ${plural ? "Keys" : "Key"}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding: 32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
            <tr>
              <td style="background-color: #0f172a; padding: 28px 32px; color: #ffffff;">
                <p style="margin: 0 0 6px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #94a3b8;">Digital Delivery</p>
                <h1 style="margin: 0; font-size: 22px; font-weight: 600; line-height: 1.3;">Your Windows 10 Pro OEM License ${plural ? "Keys" : "Key"}</h1>
                <p style="margin: 8px 0 0 0; font-size: 14px; color: #cbd5e1;">Order ${safeOrderName}</p>
              </td>
            </tr>
            <tr>
              <td style="padding: 28px 32px;">
                <p style="margin: 0 0 18px 0; font-size: 15px; line-height: 1.6; color: #334155;">
                  Thank you for your purchase! Below ${plural ? "are your digital Windows 10 Pro OEM license keys" : "is your digital Windows 10 Pro OEM license key"} for order <strong>${safeOrderName}</strong>. Please save this email for your records.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 16px 0 20px 0;">
                  ${keyItemsHtml}
                </table>

                <div style="background-color: #f8fafc; border-left: 4px solid #2563eb; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-top: 8px;">
                  <h2 style="margin: 0 0 10px 0; font-size: 15px; font-weight: 600; color: #0f172a;">Windows 10 / 11 Activation Instructions</h2>
                  <ol style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.65; color: #334155;">
                    <li>Open <strong>Settings</strong> on your PC (press <strong>Windows + I</strong>).</li>
                    <li>
                      Navigate to:
                      <ul style="margin: 4px 0 6px 0; padding-left: 18px;">
                        <li><strong>Windows 10:</strong> Update &amp; Security &rarr; Activation</li>
                        <li><strong>Windows 11:</strong> System &rarr; Activation</li>
                      </ul>
                    </li>
                    <li>Select <strong>Change product key</strong> (or <strong>Change</strong> next to Change product key).</li>
                    <li>Enter the 25-character license key above, click <strong>Next</strong>, and then click <strong>Activate</strong>.</li>
                  </ol>
                </div>

                <p style="margin: 22px 0 0 0; font-size: 13px; line-height: 1.6; color: #64748b;">
                  <strong>Tip:</strong> Make sure Windows 10 Pro or Windows 11 Pro is installed before activating. If you run into any issues during activation, reply directly to this email with your order number (${safeOrderName}) and we will be happy to assist.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding: 18px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
                This email was sent automatically following payment confirmation for order ${safeOrderName}.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildLicenseEmailText({
  orderName,
  licenseKeys,
}: Omit<SendLicenseEmailParams, "to">): string {
  const plural = licenseKeys.length > 1;
  const formattedKeys = licenseKeys
    .map((key, idx) => (plural ? `Key #${idx + 1}: ${key}` : key))
    .join("\n");

  return [
    `Thank you for your purchase!`,
    ``,
    `Order: ${orderName}`,
    `Your Windows 10 Pro OEM License ${plural ? "Keys" : "Key"}:`,
    formattedKeys,
    ``,
    `Windows 10 / 11 Activation Instructions:`,
    `1. Open Settings (press Windows + I).`,
    `2. Go to Update & Security -> Activation (Windows 10) or System -> Activation (Windows 11).`,
    `3. Select "Change product key".`,
    `4. Enter your 25-character key above, click Next, and select Activate.`,
    ``,
    `If you need any assistance, please reply to this email with your order number (${orderName}).`,
  ].join("\n");
}

export async function sendLicenseKeysEmail({
  to,
  orderName,
  licenseKeys,
}: SendLicenseEmailParams): Promise<{ id: string | null }> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.FROM_EMAIL;

  if (!apiKey || !fromEmail) {
    throw new Error(
      "Missing email configuration. Set RESEND_API_KEY and FROM_EMAIL."
    );
  }

  const resend = new Resend(apiKey);
  const plural = licenseKeys.length > 1;

  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to,
    subject: `Your Windows 10 Pro OEM License ${plural ? "Keys" : "Key"} — Order ${orderName}`,
    html: buildLicenseEmailHtml({ orderName, licenseKeys }),
    text: buildLicenseEmailText({ orderName, licenseKeys }),
  });

  if (error) {
    throw new Error(`Resend API error: ${error.message}`);
  }

  return { id: data?.id ?? null };
}
