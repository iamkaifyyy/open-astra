export const ORG_STORAGE_KEY = "open-astra-org-id";

export function getStoredOrgId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(ORG_STORAGE_KEY) || "";
}

export function setStoredOrgId(orgId: string): void {
  if (typeof window === "undefined") return;
  if (orgId) {
    window.localStorage.setItem(ORG_STORAGE_KEY, orgId);
  } else {
    window.localStorage.removeItem(ORG_STORAGE_KEY);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      message = body.message || body.error || message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export interface OrganizationItem {
  id: string;
  name: string;
  slug: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PassportItem {
  id: string;
  organizationId: string;
  templateId: string | null;
  idShort: string;
  description?: string;
  environment?: Record<string, unknown>;
  editingMode?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateItem {
  id: string;
  organizationId: string;
  idShort: string;
  description?: string;
  environment?: Record<string, unknown>;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PermalinkItem {
  id: string;
  passportId: string | null;
  organizationId: string | null;
  slug: string | null;
  kind: string;
  isOfficial: boolean;
  createdAt: string;
  updatedAt?: string;
}
