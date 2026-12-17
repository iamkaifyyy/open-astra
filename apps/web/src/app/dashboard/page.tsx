"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, type OrganizationItem } from "@/lib/api";

export default function DashboardOverviewPage() {
  const [orgs, setOrgs] = useState<OrganizationItem[]>([]);
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadOrgs() {
    const res = await apiFetch<{ result: OrganizationItem[] }>("/api/v1/organizations");
    setOrgs(res.result);
  }

  useEffect(() => {
    loadOrgs().catch((err: Error) => setError(err.message));
  }, []);

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiFetch<OrganizationItem>("/api/v1/organizations", {
        method: "POST",
        body: JSON.stringify({ name: orgName }),
      });
      window.localStorage.setItem("open-astra-org-id", created.id);
      setOrgName("");
      await loadOrgs();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create organization");
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Workspace Overview</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your organizations, Digital Product Passports, templates, and public permalinks.
        </p>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/passports"
          className="rounded-xl border border-slate-200 bg-white p-6 hover:border-slate-400"
        >
          <h2 className="font-medium text-slate-900">Passports</h2>
          <p className="mt-1 text-sm text-slate-600">Create, publish, and archive DPPs.</p>
        </Link>
        <Link
          href="/dashboard/templates"
          className="rounded-xl border border-slate-200 bg-white p-6 hover:border-slate-400"
        >
          <h2 className="font-medium text-slate-900">Templates</h2>
          <p className="mt-1 text-sm text-slate-600">Model reusable AAS product templates.</p>
        </Link>
        <Link
          href="/dashboard/permalinks"
          className="rounded-xl border border-slate-200 bg-white p-6 hover:border-slate-400"
        >
          <h2 className="font-medium text-slate-900">Permalinks</h2>
          <p className="mt-1 text-sm text-slate-600">Manage public URLs and data carriers.</p>
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-medium text-slate-900">Organizations ({orgs.length})</h2>
        <form onSubmit={handleCreateOrg} className="mt-4 flex max-w-md gap-3">
          <input
            type="text"
            required
            placeholder="New organization name"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Create
          </button>
        </form>
      </section>
    </div>
  );
}
