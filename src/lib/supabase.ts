import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type LicenseKeyStatus = "available" | "sold";

export interface LicenseKeyRow {
  id: number;
  license_key: string;
  status: LicenseKeyStatus;
  order_id: string | null;
  customer_email: string | null;
  assigned_at: string | null;
  created_at: string;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing Supabase configuration. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  cachedClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedClient;
}
