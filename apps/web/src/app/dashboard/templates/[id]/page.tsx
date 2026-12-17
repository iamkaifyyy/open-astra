"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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

export default function TemplateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [orgId, setOrgId] = useState("");
  const [template, setTemplate] = useState<TemplateItem | null>(null);
  const [idShort, setIdShort] = useState("");
  const [description, setDescription] = useState("");
  const [envJson, setEnvJson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function load(activeOrg: string) {
    const tpl = await apiFetch<TemplateItem>(`/api/v1/organizations/${activeOrg}/templates/${id}`);
    setTemplate(tpl);
    setIdShort(tpl.idShort);
    setDescription(tpl.description || "");
    setEnvJson(JSON.stringify(tpl.environment ?? {}, null, 2));
  }

  useEffect(() => {
    const activeOrg = getStoredOrgId();
    setOrgId(activeOrg);
    if (activeOrg && id) {
      load(activeOrg).catch((err: Error) => setError(err.message));
    }
  }, [id]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setError(null);
    setSavedNotice(null);
    try {
      const parsedEnv = JSON.parse(envJson) as Record<string, unknown>;
      await apiFetch(`/api/v1/organizations/${orgId}/templates/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ environment: parsedEnv }),
      });
      await apiFetch(`/api/v1/organizations/${orgId}/templates/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ idShort, description }),
      });
      await load(orgId);
      setSavedNotice("Saved template changes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save template");
    }
  }

  async function handleStatus(method: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/templates/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ method }),
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update template status");
    }
  }

  async function handleCreatePassportFromTemplate() {
    if (!orgId || !template) return;
    setError(null);
    try {
      const created = await apiFetch<PassportItem>(`/api/v1/organizations/${orgId}/passports`, {
        method: "POST",
        body: JSON.stringify({ templateId: template.id, idShort: `${template.idShort} Passport` }),
      });
      router.push(`/dashboard/passports/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create passport from template");
    }
  }

  async function handleDelete() {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/templates/${id}`, { method: "DELETE" });
      router.push("/dashboard/templates");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete template");
    }
  }

  if (!orgId) {
    return <p className="text-sm text-slate-600">Select an organization first.</p>;
  }

  if (!template && !error) {
    return <p className="text-sm text-slate-500">Loading template...</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/dashboard/templates" className="text-sm text-slate-600 underline">
            ← Back to Templates
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            {template?.idShort || "Template"}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">{id}</p>
        </div>
        {template && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800">
              {template.status}
            </span>
            <button
              type="button"
              onClick={handleCreatePassportFromTemplate}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              Create Passport
            </button>
            {template.status !== DigitalProductDocumentStatusDto.Published && (
              <button
                type="button"
                onClick={() =>
                  handleStatus(DigitalProductDocumentStatusModificationMethodDto.Publish)
                }
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
              >
                Publish
              </button>
            )}
            {template.status !== DigitalProductDocumentStatusDto.Archived && (
              <button
                type="button"
                onClick={() =>
                  handleStatus(DigitalProductDocumentStatusModificationMethodDto.Archive)
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
              >
                Archive
              </button>
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs text-rose-700"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {savedNotice && (
        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{savedNotice}</div>
      )}

      {template && (
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-medium text-slate-900">Template Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-700">Name (idShort)</span>
              <input
                type="text"
                required
                value={idShort}
                onChange={(e) => setIdShort(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-700">Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-slate-700">AAS Environment (JSON)</span>
            <textarea
              rows={10}
              value={envJson}
              onChange={(e) => setEnvJson(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-slate-100"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Save Changes
          </button>
        </form>
      )}
    </div>
  );
}
