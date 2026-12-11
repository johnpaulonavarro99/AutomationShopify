"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

async function isAuthorized(fallbackPassword?: string | null): Promise<boolean> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (verifyAdminSessionToken(sessionToken)) {
    return true;
  }
  return verifyAdminPassword(fallbackPassword);
}

export async function loginAction(formData: FormData): Promise<void> {
  const password = String(formData.get("password") ?? "");

  if (!verifyAdminPassword(password)) {
    redirect("/?error=invalid_password");
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  redirect("/");
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  redirect("/");
}

export interface BulkInsertState {
  status: "idle" | "success" | "error";
  message: string;
}

export async function bulkInsertKeysAction(
  _prevState: BulkInsertState,
  formData: FormData
): Promise<BulkInsertState> {
  const queryPassword = formData.get("authPassword")?.toString() ?? null;
  if (!(await isAuthorized(queryPassword))) {
    return { status: "error", message: "Unauthorized. Please sign in again." };
  }

  const rawText = String(formData.get("keys") ?? "");
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      status: "error",
      message: "Please paste at least one license key (one per line).",
    };
  }

  // Deduplicate keys within the pasted batch while preserving order
  const uniqueKeys = Array.from(new Set(lines));
  const batchDuplicateCount = lines.length - uniqueKeys.length;

  try {
    const supabase = getSupabaseAdmin();
    const rowsToInsert = uniqueKeys.map((license_key) => ({
      license_key,
      status: "available" as const,
    }));

    const { data, error } = await supabase
      .from("license_keys")
      .upsert(rowsToInsert, {
        onConflict: "license_key",
        ignoreDuplicates: true,
      })
      .select("id");

    if (error) {
      return {
        status: "error",
        message: `Supabase insert failed: ${error.message}`,
      };
    }

    const insertedCount = data?.length ?? 0;
    const existingDuplicateCount = uniqueKeys.length - insertedCount;
    const totalSkipped = batchDuplicateCount + existingDuplicateCount;

    revalidatePath("/");

    const parts = [
      `Added ${insertedCount} new ${insertedCount === 1 ? "key" : "keys"}.`,
    ];
    if (totalSkipped > 0) {
      parts.push(
        `Skipped ${totalSkipped} duplicate ${totalSkipped === 1 ? "key" : "keys"}.`
      );
    }

    return {
      status: "success",
      message: parts.join(" "),
    };
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof Error ? err.message : "Unexpected error inserting keys.",
    };
  }
}

export async function deleteAvailableKeyAction(formData: FormData): Promise<void> {
  const queryPassword = formData.get("authPassword")?.toString() ?? null;
  if (!(await isAuthorized(queryPassword))) {
    return;
  }

  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) {
    return;
  }

  const supabase = getSupabaseAdmin();
  await supabase
    .from("license_keys")
    .delete()
    .eq("id", id)
    .eq("status", "available");

  revalidatePath("/");
}
