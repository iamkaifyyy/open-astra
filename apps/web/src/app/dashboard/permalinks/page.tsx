"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, type PermalinkItem } from "@/lib/api";

export default function PermalinksPage() {
  const [items, setItems] = useState<PermalinkItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const orgId = window.localStorage.getItem("open-astra-org-id") || "";
    if (!orgId) return;
    apiFetch<{ result: PermalinkItem[] }>(`/api/v1/organizations/${orgId}/permalinks`)
      .then((res) => setItems(res.result))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Permalinks</h1>
      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Permalink</th>
              <th className="px-4 py-3 font-medium">Kind</th>
              <th className="px-4 py-3 font-medium">Official</th>
              <th className="px-4 py-3 font-medium">Public View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((item) => {
              const ref = item.slug || item.id;
              return (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{ref}</td>
                  <td className="px-4 py-3">{item.kind}</td>
                  <td className="px-4 py-3">{item.isOfficial ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">
                    <Link href={`/p/${ref}`} className="text-slate-900 underline">
                      /p/{ref}
                    </Link>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No permalinks yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
