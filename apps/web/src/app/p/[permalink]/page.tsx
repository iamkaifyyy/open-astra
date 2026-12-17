import Link from "next/link";

interface PublicPassportPayload {
  permalinkId: string;
  slug: string | null;
  isOfficial: boolean;
  passport: {
    id: string;
    idShort: string;
    status: string;
    environment: unknown;
    updatedAt: string;
  };
}

export default async function PublicPassportPage({
  params,
}: {
  params: Promise<{ permalink: string }>;
}) {
  const { permalink } = await params;
  const apiOrigin = process.env.OPEN_ASTRA_EXPRESS_ORIGIN || "http://127.0.0.1:4001";

  let data: PublicPassportPayload | null = null;
  let errorMessage: string | null = null;

  try {
    const res = await fetch(`${apiOrigin}/api/v1/p/${encodeURIComponent(permalink)}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      errorMessage = `Passport unavailable (${res.status})`;
    } else {
      data = (await res.json()) as PublicPassportPayload;
    }
  } catch {
    errorMessage = "Could not reach Express API";
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-6">
        <Link href="/" className="text-sm text-slate-600 underline">
          ← open-astra
        </Link>
      </div>

      {data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold text-slate-900">{data.passport.idShort}</h1>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              {data.passport.status}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Passport ID: {data.passport.id} · Permalink: {data.slug || data.permalinkId}
          </p>

          <h2 className="mt-6 text-sm font-medium text-slate-700">AAS Environment</h2>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
            {JSON.stringify(data.passport.environment, null, 2)}
          </pre>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Passport Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">{errorMessage}</p>
        </div>
      )}
    </main>
  );
}
