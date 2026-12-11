import { cookies } from "next/headers";
import { loginAction } from "@/app/actions";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import {
  ADMIN_SESSION_COOKIE,
  isAdminPasswordConfigured,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "@/lib/auth";
import { getSupabaseAdmin, type LicenseKeyRow } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{
    password?: string;
    error?: string;
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const cookieStore = await cookies();

  if (!isAdminPasswordConfigured()) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-amber-300 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">
            Admin Password Not Configured
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Set the <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">ADMIN_PASSWORD</code>{" "}
            environment variable in your <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{" "}
            file or Vercel Project Settings to unlock the dashboard.
          </p>
        </div>
      </main>
    );
  }

  const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const hasValidCookie = verifyAdminSessionToken(sessionToken);
  const queryPassword =
    typeof params.password === "string" ? params.password : undefined;
  const hasValidQueryPassword = verifyAdminPassword(queryPassword);
  const isAuthenticated = hasValidCookie || hasValidQueryPassword;

  if (!isAuthenticated) {
    const showInvalidError =
      params.error === "invalid_password" || Boolean(queryPassword);

    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Admin Access
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              License Key Dispenser
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Enter your admin password to view inventory and add keys.
            </p>
          </div>

          {showInvalidError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              Invalid password. Please try again.
            </div>
          )}

          <form action={loginAction} className="space-y-4">
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Admin Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoFocus
                placeholder="Enter ADMIN_PASSWORD"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
            >
              Sign in
            </button>
          </form>
        </div>
      </main>
    );
  }

  let availableKeys: LicenseKeyRow[] = [];
  let soldKeys: LicenseKeyRow[] = [];
  let dbError: string | null = null;

  try {
    const supabase = getSupabaseAdmin();

    const [availableResult, soldResult] = await Promise.all([
      supabase
        .from("license_keys")
        .select("*")
        .eq("status", "available")
        .order("id", { ascending: true }),
      supabase
        .from("license_keys")
        .select("*")
        .eq("status", "sold")
        .order("assigned_at", { ascending: false })
        .order("id", { ascending: false }),
    ]);

    if (availableResult.error) {
      dbError = availableResult.error.message;
    } else {
      availableKeys = (availableResult.data ?? []) as LicenseKeyRow[];
    }

    if (soldResult.error) {
      dbError = dbError
        ? `${dbError}; ${soldResult.error.message}`
        : soldResult.error.message;
    } else {
      soldKeys = (soldResult.data ?? []) as LicenseKeyRow[];
    }
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "Failed to connect to Supabase. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.";
  }

  return (
    <main>
      <AdminDashboardClient
        availableKeys={availableKeys}
        soldKeys={soldKeys}
        dbError={dbError}
        queryPassword={hasValidQueryPassword && !hasValidCookie ? queryPassword : undefined}
      />
    </main>
  );
}
