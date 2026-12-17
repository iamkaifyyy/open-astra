"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  apiFetch,
  getStoredOrgId,
  type PassportItem,
  type PermalinkItem,
} from "@/lib/api";

export default function PermalinksPage() {
  const [orgId, setOrgId] = useState("");
  const [items, setItems] = useState<PermalinkItem[]>([]);
  const [passports, setPassports] = useState<PassportItem[]>([]);
  const [passportId, setPassportId] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load(activeOrg: string) {
    const [plRes, pRes] = await Promise.all([
      apiFetch<{ result: PermalinkItem[] }>(`/api/v1/organizations/${activeOrg}/permalinks`),
      apiFetch<{ result: PassportItem[] }>(`/api/v1/organizations/${activeOrg}/passports`),
    ]);
    setItems(plRes.result);
    setPassports(pRes.result);
    setPassportId((prev) => prev || pRes.result[0]?.id || "");
  }

  useEffect(() => {
    const id = getStoredOrgId();
    setOrgId(id);
    if (!id) return;
    load(id).catch((err: Error) => setError(err.message));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !passportId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks`, {
        method: "POST",
        body: JSON.stringify({
          passportId,
          slug: slug.trim() ? slug.trim() : null,
        }),
      });
      setSlug("");
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create permalink");
    }
  }

  async function handleSetOfficial(id: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isOfficial: true }),
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update permalink");
    }
  }

  async function handleDelete(id: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks/${id}`, { method: "DELETE" });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete permalink");
    }
  }

  if (!orgId) {
    return <p className="text-sm text-slate-600">Create an organization in Overview first.</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Permalinks</h1>
      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {passports.length > 0 && (
        <form onSubmit={handleCreate} className="flex flex-wrap gap-3">
          <select
            value={passportId}
            onChange={(e) => setPassportId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {passports.map((p) => (
              <option key={p.id} value={p.id}>
                {p.idShort}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Optional custom slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="min-w-52 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            New Permalink
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Permalink</th>
              <th className="px-4 py-3 font-medium">Kind</th>
              <th className="px-4 py-3 font-medium">Official</th>
              <th className="px-4 py-3 font-medium">Public View</th>
              <th className="px-4 py-3 font-medium">Actions</th>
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
                  <td className="flex gap-2 px-4 py-3">
                    {!item.isOfficial && (
                      <button
                        type="button"
                        onClick={() => handleSetOfficial(item.id)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                      >
                        Set Official
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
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
