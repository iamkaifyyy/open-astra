"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  apiFetch,
  getStoredOrgId,
  setStoredOrgId,
  type OrganizationItem,
} from "@/lib/api";

export default function OrganizationsPage() {
  const [items, setItems] = useState<OrganizationItem[]>([]);
  const [activeOrgId, setActiveOrgId] = useState("");
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await apiFetch<{ result: OrganizationItem[] }>("/api/v1/organizations");
    setItems(res.result);
    setActiveOrgId(getStoredOrgId());
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiFetch<OrganizationItem>("/api/v1/organizations", {
        method: "POST",
        body: JSON.stringify({ name: newName }),
      });
      setStoredOrgId(created.id);
      setNewName("");
      await load();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create organization");
    }
  }

  async function handleRename(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editingName }),
      });
      setEditingId(null);
      setEditingName("");
      await load();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename organization");
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/organizations/${id}`, { method: "DELETE" });
      if (getStoredOrgId() === id) {
        setStoredOrgId("");
      }
      await load();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete organization");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Organizations</h1>
      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <form onSubmit={handleCreate} className="flex max-w-md gap-3">
        <input
          type="text"
          required
          minLength={2}
          placeholder="New organization name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New Organization
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">ID</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((org) => (
              <tr key={org.id}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {editingId === org.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(org.id)}
                        className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span>
                      {org.name}
                      {activeOrgId === org.id && (
                        <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                          Active
                        </span>
                      )}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{org.id}</td>
                <td className="flex gap-2 px-4 py-3">
                  {activeOrgId !== org.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setStoredOrgId(org.id);
                        window.location.reload();
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                    >
                      Use
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(org.id);
                      setEditingName(org.name);
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(org.id)}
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
                  No organizations yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
