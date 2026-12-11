import { NextResponse } from "next/server";
import { sendLicenseKeysEmail } from "@/lib/email";
import {
  extractWindowsLicenseQuantity,
  resolveOrderEmail,
  verifyShopifyHmac,
  type ShopifyOrderPayload,
} from "@/lib/shopify";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[shopify-webhook] SHOPIFY_WEBHOOK_SECRET is not configured");
    return NextResponse.json(
      { error: "Server webhook secret is not configured" },
      { status: 500 }
    );
  }

  // 1. Read the raw body before parsing JSON for accurate HMAC verification
  const rawBody = await req.text();
  const hmacHeader = req.headers.get("x-shopify-hmac-sha256");

  if (!verifyShopifyHmac(rawBody, hmacHeader, webhookSecret)) {
    return NextResponse.json({ error: "Invalid HMAC signature" }, { status: 401 });
  }

  // 2. Parse the Shopify order payload
  let order: ShopifyOrderPayload;
  try {
    order = JSON.parse(rawBody) as ShopifyOrderPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (order.id === undefined || order.id === null || String(order.id).trim() === "") {
    return NextResponse.json({ error: "Missing order.id in payload" }, { status: 400 });
  }

  const orderId = String(order.id);
  const orderName =
    typeof order.name === "string" && order.name.trim().length > 0
      ? order.name.trim()
      : `#${orderId}`;

  // 3. Check if any line_item matches "Windows 10 Pro OEM License" (case-insensitive)
  const quantity = extractWindowsLicenseQuantity(order);
  if (quantity <= 0) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      orderId,
      reason: "Order does not contain Windows 10 Pro OEM License items",
    });
  }

  const customerEmail = resolveOrderEmail(order);
  if (!customerEmail) {
    console.error(`[shopify-webhook] Order ${orderId} (${orderName}) has no customer email`);
    return NextResponse.json(
      { error: "Order does not include a customer email address" },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();

    // 4. Idempotency check: if this order_id already has assigned keys, return 200 immediately
    const { data: existingKeys, error: existingError } = await supabase
      .from("license_keys")
      .select("id")
      .eq("order_id", orderId)
      .limit(1);

    if (existingError) {
      console.error("[shopify-webhook] Idempotency check failed:", existingError);
      return NextResponse.json(
        { error: "Database error during idempotency check" },
        { status: 500 }
      );
    }

    if (existingKeys && existingKeys.length > 0) {
      return NextResponse.json({
        ok: true,
        idempotent: true,
        orderId,
        message: "Order already fulfilled; skipping duplicate delivery",
      });
    }

    // 5. Fetch exact quantity of available keys ordered by id ascending
    const { data: availableRows, error: fetchError } = await supabase
      .from("license_keys")
      .select("id, license_key")
      .eq("status", "available")
      .order("id", { ascending: true })
      .limit(quantity);

    if (fetchError) {
      console.error("[shopify-webhook] Failed to query available keys:", fetchError);
      return NextResponse.json(
        { error: "Database error querying available license keys" },
        { status: 500 }
      );
    }

    if (!availableRows || availableRows.length < quantity) {
      console.error(
        `[shopify-webhook] Insufficient stock for order ${orderId} (${orderName}): needed ${quantity}, found ${availableRows?.length ?? 0}`
      );
      return NextResponse.json(
        {
          error: "Insufficient available license keys in inventory",
          needed: quantity,
          available: availableRows?.length ?? 0,
        },
        { status: 500 }
      );
    }

    const selectedIds = availableRows.map((row) => row.id);
    const assignedAt = new Date().toISOString();

    // 6. Atomically mark selected rows as sold (guarded by status = 'available')
    const { data: updatedRows, error: updateError } = await supabase
      .from("license_keys")
      .update({
        status: "sold",
        order_id: orderId,
        customer_email: customerEmail,
        assigned_at: assignedAt,
      })
      .in("id", selectedIds)
      .eq("status", "available")
      .select("id, license_key")
      .order("id", { ascending: true });

    if (updateError) {
      console.error("[shopify-webhook] Failed to update license keys:", updateError);
      return NextResponse.json(
        { error: "Database error assigning license keys" },
        { status: 500 }
      );
    }

    if (!updatedRows || updatedRows.length !== quantity) {
      // A concurrent request claimed one or more rows — roll back partial assignment so Shopify retries cleanly
      const claimedIds = (updatedRows ?? []).map((row) => row.id);
      if (claimedIds.length > 0) {
        await supabase
          .from("license_keys")
          .update({
            status: "available",
            order_id: null,
            customer_email: null,
            assigned_at: null,
          })
          .in("id", claimedIds)
          .eq("order_id", orderId);
      }

      console.warn(
        `[shopify-webhook] Concurrency conflict for order ${orderId}; rolled back ${claimedIds.length} keys`
      );
      return NextResponse.json(
        { error: "Concurrent inventory update conflict; please retry" },
        { status: 409 }
      );
    }

    const assignedKeys = updatedRows.map((row) => row.license_key);

    // 7. Send the HTML email via Resend
    try {
      const emailResult = await sendLicenseKeysEmail({
        to: customerEmail,
        orderName,
        licenseKeys: assignedKeys,
      });

      return NextResponse.json({
        ok: true,
        orderId,
        orderName,
        dispensedCount: assignedKeys.length,
        emailId: emailResult.id,
      });
    } catch (emailError) {
      // Release keys back to available if Resend rejected the send so webhook retry succeeds
      const updatedIds = updatedRows.map((row) => row.id);
      await supabase
        .from("license_keys")
        .update({
          status: "available",
          order_id: null,
          customer_email: null,
          assigned_at: null,
        })
        .in("id", updatedIds)
        .eq("order_id", orderId);

      console.error(
        `[shopify-webhook] Resend email failed for order ${orderId}; keys reverted:`,
        emailError
      );
      return NextResponse.json(
        { error: "Failed to send license key email" },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error("[shopify-webhook] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
