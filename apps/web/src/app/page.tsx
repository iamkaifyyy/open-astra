"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { StatusDto } from "@open-astra/dto";
import { apiFetch } from "@/lib/api";

export default function HomePage() {
  const [status, setStatus] = useState<StatusDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<StatusDto>("/api/v1/status")
      .then(setStatus)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          Next.js + Express 5 + MongoDB (npm Turborepo)
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900">open-astra</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Open-source Digital Product Passport platform built on the IEC 63278 Asset Administration
          Shell (AAS) model.
        </p>

        <div className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          Express API Status:{" "}
          {status ? (
            <span className="font-medium text-emerald-700">Online (v{status.version})</span>
          ) : error ? (
            <span className="font-medium text-rose-600">Offline ({error})</span>
          ) : (
            <span className="text-slate-500">Checking...</span>
          )}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
