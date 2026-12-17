"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationMethodDto,
} from "@open-astra/dto";
import {
  apiFetch,
  getStoredOrgId,
  type PassportItem,
  type TemplateItem,
} from "@/lib/api";

export default function PassportsPage() {
  const [orgId, setOrgId] = useState("");
  const [items, setItems] = useState<PassportItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [idShort, setIdShort] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load(activeOrg: string, status = statusFilter) {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const [passportsRes, templatesRes] = await Promise.all([
      apiFetch<{ result: PassportItem[] }>(`/api/v1/organizations/${activeOrg}/passports${query}`),
      apiFetch<{ result: TemplateItem[] }>(`/api/v1/organizations/${activeOrg}/templates`),
    ]);
    setItems(passportsRes.result);
    setTemplates(templatesRes.result);
  }

  useEffect(() => {
    const id = getStoredOrgId();
    setOrgId(id);
    if (id) {
      load(id, "").catch((err: Error) => setError(err.message));
    }
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports`, {
        method: "POST",
        body: JSON.stringify({
          idShort,
          ...(templateId ? { templateId } : {}),
        }),
      });
      setIdShort("");
      setTemplateId("");
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create passport");
    }
  }

  async function updateStatus(id: string, method: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ method }),
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update passport status");
    }
  }

  async function handleDelete(id: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}`, { method: "DELETE" });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete passport");
    }
  }

  if (!orgId) {
    return (
      <p className="text-sm text-slate-600">Create an organization in Overview first.</p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">Digital Product Passports</h1>
        <select
          value={statusFilter}
          onChange={(e) => {
            const next = e.target.value;
            setStatusFilter(next);
            load(orgId, next).catch((err: Error) => setError(err.message));
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          <option value={DigitalProductDocumentStatusDto.Draft}>Draft</option>
          <option value={DigitalProductDocumentStatusDto.Published}>Published</option>
          <option value={DigitalProductDocumentStatusDto.Archived}>Archived</option>
        </select>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <form onSubmit={handleCreate} className="flex flex-wrap gap-3">
        <input
          type="text"
          required
          placeholder="Passport name (idShort)"
          value={idShort}
          onChange={(e) => setIdShort(e.target.value)}
          className="min-w-60 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Blank passport</option>
          {templates.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              From template: {tpl.idShort}
            </option>
          ))}
        </select>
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
                <td className="px-4 py-3 font-medium text-slate-900">
                  <Link href={`/dashboard/passports/${item.id}`} className="underline">
                    {item.idShort}
                  </Link>
                </td>
                <td className="px-4 py-3">{item.status}</td>
                <td className="flex flex-wrap gap-2 px-4 py-3">
                  <Link
                    href={`/dashboard/passports/${item.id}`}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                  >
                    Open
                  </Link>
                  {item.status !== DigitalProductDocumentStatusDto.Published && (
                    <button
                      type="button"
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
                  {item.status === DigitalProductDocumentStatusDto.Archived && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus(
                          item.id,
                          DigitalProductDocumentStatusModificationMethodDto.Restore,
                        )
                      }
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                    >
                      Restore
                    </button>
                  )}
                  {item.status !== DigitalProductDocumentStatusDto.Archived && (
                    <button
                      type="button"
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
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700"
                  >
                    Delete
                  </button>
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
