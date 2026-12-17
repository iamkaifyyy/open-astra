"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  apiFetch,
  getStoredOrgId,
  setStoredOrgId,
  type OrganizationItem,
} from "@/lib/api";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [orgs, setOrgs] = useState<OrganizationItem[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    apiFetch<{ result: OrganizationItem[] }>("/api/v1/organizations")
      .then((data) => {
        setOrgs(data.result);
        const saved = getStoredOrgId();
        const chosen = data.result.find((o) => o.id === saved)?.id || data.result[0]?.id || "";
        setActiveOrgId(chosen);
        setStoredOrgId(chosen);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const navItems = [
    { href: "/dashboard", label: "Overview" },
    { href: "/dashboard/organizations", label: "Organizations" },
    { href: "/dashboard/passports", label: "Passports" },
    { href: "/dashboard/templates", label: "Templates" },
    { href: "/dashboard/permalinks", label: "Permalinks" },
  ];

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-8">
            <Link href="/dashboard" className="text-lg font-semibold text-slate-900">
              open-astra
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              {navItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      isActive
                        ? "font-medium text-slate-900 underline underline-offset-4"
                        : "text-slate-600 hover:text-slate-900"
                    }
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {orgs.length > 0 && (
              <select
                value={activeOrgId}
                onChange={(e) => {
                  setActiveOrgId(e.target.value);
                  setStoredOrgId(e.target.value);
                  window.location.reload();
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                {orgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
