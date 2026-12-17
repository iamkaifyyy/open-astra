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
  type PermalinkItem,
} from "@/lib/api";

export default function PassportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [orgId, setOrgId] = useState("");
  const [passport, setPassport] = useState<PassportItem | null>(null);
  const [permalinks, setPermalinks] = useState<PermalinkItem[]>([]);
  const [idShort, setIdShort] = useState("");
  const [description, setDescription] = useState("");
  const [envJson, setEnvJson] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function load(activeOrg: string) {
    const [p, pl] = await Promise.all([
      apiFetch<PassportItem>(`/api/v1/organizations/${activeOrg}/passports/${id}`),
      apiFetch<{ result: PermalinkItem[] }>(
        `/api/v1/organizations/${activeOrg}/passports/${id}/permalinks`,
      ),
    ]);
    setPassport(p);
    setIdShort(p.idShort);
    setDescription(p.description || "");
    setEnvJson(JSON.stringify(p.environment ?? {}, null, 2));
    setPermalinks(pl.result);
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
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ environment: parsedEnv }),
      });
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ idShort, description }),
      });
      await load(orgId);
      setSavedNotice("Saved passport changes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save passport");
    }
  }

  async function handleStatus(method: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ method }),
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handleCreatePermalink(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks`, {
        method: "POST",
        body: JSON.stringify({
          passportId: id,
          slug: slug.trim() ? slug.trim() : null,
        }),
      });
      setSlug("");
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create permalink");
    }
  }

  async function handleSetOfficial(permalinkId: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks/${permalinkId}`, {
        method: "PATCH",
        body: JSON.stringify({ isOfficial: true }),
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set official permalink");
    }
  }

  async function handleDeletePermalink(permalinkId: string) {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/permalinks/${permalinkId}`, {
        method: "DELETE",
      });
      await load(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete permalink");
    }
  }

  async function handleDeletePassport() {
    if (!orgId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${orgId}/passports/${id}`, { method: "DELETE" });
      router.push("/dashboard/passports");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete passport");
    }
  }

  if (!orgId) {
    return <p className="text-sm text-slate-600">Select an organization first.</p>;
  }

  if (!passport && !error) {
    return <p className="text-sm text-slate-500">Loading passport...</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/dashboard/passports" className="text-sm text-slate-600 underline">
            ← Back to Passports
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            {passport?.idShort || "Passport"}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">{id}</p>
        </div>
        {passport && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800">
              {passport.status}
            </span>
            {passport.status !== DigitalProductDocumentStatusDto.Published && (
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
            {passport.status === DigitalProductDocumentStatusDto.Archived && (
              <button
                type="button"
                onClick={() =>
                  handleStatus(DigitalProductDocumentStatusModificationMethodDto.Restore)
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
              >
                Restore
              </button>
            )}
            {passport.status !== DigitalProductDocumentStatusDto.Archived && (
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
              onClick={handleDeletePassport}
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

      {passport && (
        <>
          <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-medium text-slate-900">Passport Details</h2>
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

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-medium text-slate-900">Permalinks ({permalinks.length})</h2>
            <form onSubmit={handleCreatePermalink} className="flex max-w-md gap-3">
              <input
                type="text"
                placeholder="Optional custom slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Add Permalink
              </button>
            </form>

            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {permalinks.map((pl) => {
                const ref = pl.slug || pl.id;
                return (
                  <div key={pl.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <Link href={`/p/${ref}`} className="font-mono text-xs text-slate-900 underline">
                        /p/{ref}
                      </Link>
                      {pl.isOfficial && (
                        <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                          Official
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {!pl.isOfficial && (
                        <button
                          type="button"
                          onClick={() => handleSetOfficial(pl.id)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                        >
                          Set Official
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeletePermalink(pl.id)}
                        className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
              {permalinks.length === 0 && (
                <p className="px-4 py-4 text-center text-sm text-slate-500">No permalinks yet.</p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
