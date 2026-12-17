"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationMethodDto,
} from "@open-astra/dto";
import { apiFetch, type PassportItem } from "@/lib/api";

export default function PassportsPage() {
  const [orgId, setOrgId] = useState("");
  const [items, setItems] = useState<PassportItem[]>([]);
  const [idShort, setIdShort] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load(activeOrg: string) {
    const res = await apiFetch<{ result: PassportItem[] }>(
      `/api/v1/organizations/${activeOrg}/passports`,
    );
    setItems(res.result);
  }

  useEffect(() => {
    const id = window.localStorage.getItem("open-astra-org-id") || "";
    setOrgId(id);
    if (id) {
      load(id).catch((err: Error) => setError(err.message));
    }
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports`, {
        method: "POST",
        body: JSON.stringify({ idShort }),
      });
      setIdShort("");
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create passport");
    }
  }

  async function updateStatus(id: string, method: string) {
    if (!orgId) return;
    await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ method }),
    });
    await load(orgId);
  }

  if (!orgId) {
    return (
      <p className="text-sm text-slate-600">Create an organization in Overview first.</p>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Digital Product Passports</h1>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <form onSubmit={handleCreate} className="flex max-w-md gap-3">
        <input
          type="text"
          required
          placeholder="Passport name (idShort)"
          value={idShort}
          onChange={(e) => setIdShort(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New Passport
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{item.idShort}</td>
                <td className="px-4 py-3">{item.status}</td>
                <td className="flex gap-2 px-4 py-3">
                  {item.status !== DigitalProductDocumentStatusDto.Published && (
                    <button
                      onClick={() =>
                        updateStatus(
                          item.id,
                          DigitalProductDocumentStatusModificationMethodDto.Publish,
                        )
                      }
                      className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Publish
                    </button>
                  )}
                  {item.status !== DigitalProductDocumentStatusDto.Archived && (
                    <button
                      onClick={() =>
                        updateStatus(
                          item.id,
                          DigitalProductDocumentStatusModificationMethodDto.Archive,
                        )
                      }
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                    >
                      Archive
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                  No passports yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
