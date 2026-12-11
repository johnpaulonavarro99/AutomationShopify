"use client";

import { useActionState, useMemo, useState } from "react";
import {
  bulkInsertKeysAction,
  deleteAvailableKeyAction,
  logoutAction,
  type BulkInsertState,
} from "@/app/actions";
import type { LicenseKeyRow } from "@/lib/supabase";

interface AdminDashboardClientProps {
  availableKeys: LicenseKeyRow[];
  soldKeys: LicenseKeyRow[];
  dbError: string | null;
  queryPassword?: string;
}

const initialBulkState: BulkInsertState = {
  status: "idle",
  message: "",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminDashboardClient({
  availableKeys,
  soldKeys,
  dbError,
  queryPassword,
}: AdminDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<"available" | "sold">("available");
  const [search, setSearch] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [copiedKeyId, setCopiedKeyId] = useState<number | null>(null);

  const [bulkState, bulkFormAction, isSubmitting] = useActionState(
    async (prev: BulkInsertState, formData: FormData) => {
      const result = await bulkInsertKeysAction(prev, formData);
      if (result.status === "success") {
        setBulkInput("");
      }
      return result;
    },
    initialBulkState
  );

  const pastedCount = useMemo(() => {
    return bulkInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0).length;
  }, [bulkInput]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredAvailable = useMemo(() => {
    if (!normalizedSearch) return availableKeys;
    return availableKeys.filter(
      (row) =>
        row.license_key.toLowerCase().includes(normalizedSearch) ||
        String(row.id).includes(normalizedSearch)
    );
  }, [availableKeys, normalizedSearch]);

  const filteredSold = useMemo(() => {
    if (!normalizedSearch) return soldKeys;
    return soldKeys.filter(
      (row) =>
        row.license_key.toLowerCase().includes(normalizedSearch) ||
        (row.order_id ?? "").toLowerCase().includes(normalizedSearch) ||
        (row.customer_email ?? "").toLowerCase().includes(normalizedSearch)
    );
  }, [soldKeys, normalizedSearch]);

  async function handleCopy(row: LicenseKeyRow) {
    try {
      await navigator.clipboard.writeText(row.license_key);
      setCopiedKeyId(row.id);
      setTimeout(() => {
        setCopiedKeyId((current) => (current === row.id ? null : current));
      }, 1600);
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  }

  const totalKeys = availableKeys.length + soldKeys.length;
  const lowStock = availableKeys.length <= 5;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Windows License Key Dispenser
            </h1>
            <span className="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-100">
              POST /api/webhooks/shopify
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Automated fulfillment for{" "}
            <span className="font-medium text-slate-800">
              Windows 10 Pro OEM License
            </span>{" "}
            Shopify orders.
          </p>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            Sign out
          </button>
        </form>
      </header>

      {dbError && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Supabase connection notice</p>
          <p className="mt-1">{dbError}</p>
        </div>
      )}

      {/* KPI Cards */}
      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Available Keys</p>
            {lowStock && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                Low stock
              </span>
            )}
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-600">
            {availableKeys.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ready to dispense in FIFO order
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-sm font-medium text-slate-500">Sold Keys</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-blue-600">
            {soldKeys.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Assigned and emailed to customers
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-sm font-medium text-slate-500">Total Inventory</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {totalKeys}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            All keys tracked in Supabase
          </p>
        </div>
      </section>

      {/* Bulk Paste Form */}
      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Add License Keys in Bulk
            </h2>
            <p className="text-sm text-slate-500">
              Paste one product key per line. Empty lines and duplicates are
              automatically skipped.
            </p>
          </div>
          {pastedCount > 0 && (
            <span className="inline-flex w-fit items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              {pastedCount} {pastedCount === 1 ? "key" : "keys"} ready
            </span>
          )}
        </div>

        <form action={bulkFormAction} className="space-y-4">
          {queryPassword && (
            <input type="hidden" name="authPassword" value={queryPassword} />
          )}

          <textarea
            name="keys"
            rows={5}
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            placeholder={
              "XXXXX-XXXXX-XXXXX-XXXXX-XXXXX\nYYYYY-YYYYY-YYYYY-YYYYY-YYYYY"
            }
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              disabled={isSubmitting || pastedCount === 0}
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Inserting keys..." : "Insert Keys into Supabase"}
            </button>

            {bulkState.status !== "idle" && (
              <p
                className={`text-sm font-medium ${
                  bulkState.status === "success"
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {bulkState.message}
              </p>
            )}
          </div>
        </form>
      </section>

      {/* Keys Table Section */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("available")}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === "available"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Available ({availableKeys.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sold")}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === "sold"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Sold ({soldKeys.length})
            </button>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === "available"
                ? "Filter available keys..."
                : "Filter by key, order ID, or email..."
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none sm:w-72"
          />
        </div>

        <div className="overflow-x-auto">
          {activeTab === "available" ? (
            filteredAvailable.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {availableKeys.length === 0
                  ? "No available keys in inventory. Paste new keys above to restock."
                  : "No available keys match your filter."}
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">ID</th>
                    <th className="px-6 py-3">License Key</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Added</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredAvailable.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-slate-500">
                        #{row.id}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 font-mono text-sm font-medium text-slate-900">
                        {row.license_key}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20">
                          available
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                        {formatDate(row.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(row)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {copiedKeyId === row.id ? "Copied" : "Copy"}
                          </button>
                          <form action={deleteAvailableKeyAction}>
                            <input type="hidden" name="id" value={row.id} />
                            {queryPassword && (
                              <input
                                type="hidden"
                                name="authPassword"
                                value={queryPassword}
                              />
                            )}
                            <button
                              type="submit"
                              className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : filteredSold.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {soldKeys.length === 0
                ? "No keys have been dispensed yet."
                : "No sold keys match your filter."}
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">License Key</th>
                  <th className="px-6 py-3">Order ID</th>
                  <th className="px-6 py-3">Customer Email</th>
                  <th className="px-6 py-3">Assigned At</th>
                  <th className="px-6 py-3 text-right">Copy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredSold.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-slate-500">
                      #{row.id}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-sm font-medium text-slate-900">
                      {row.license_key}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-slate-700">
                      {row.order_id ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-slate-700">
                      {row.customer_email ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                      {formatDate(row.assigned_at)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleCopy(row)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {copiedKeyId === row.id ? "Copied" : "Copy"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
