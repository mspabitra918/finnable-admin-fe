// Typed client for the Finnable admin API. Requests go to this app's own
// origin (/api/*), which next.config.ts rewrites to the Express backend.
import type {
  AdminUser,
  Analytics,
  AnalyticsRange,
  ApplicationDetail,
  ApplicationListItem,
  AuditEntry,
  BankVerification,
  ContactMessage,
  Paginated,
  Role,
  Stats,
} from "./types";

const TOKEN_KEY = "finnable_admin_token";

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

/** Called on any 401 from an authenticated request, so the app can sign out. */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

type Query = Record<string, string | number | undefined | null>;
type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; query?: Query; body?: unknown };

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return `/api/admin${path}${qs ? `?${qs}` : ""}`;
}

async function send(path: string, { method = "GET", query, body }: Options = {}): Promise<Response> {
  const token = tokenStore.get();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* non-JSON error body */
    }
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(message, res.status);
  }
  return res;
}

async function json<T>(path: string, opts?: Options): Promise<T> {
  return (await send(path, opts)).json() as Promise<T>;
}

/** Fetches a file endpoint with the auth header and hands it to the browser as a download. */
async function download(path: string, fallbackName: string) {
  const res = await send(path);
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ListApplicationsParams {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  all?: boolean;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export const api = {
  // ── Auth ──────────────────────────────────────────────
  login: (email: string, password: string) =>
    json<{ success: true; user: AdminUser; token: string }>("/auth", { method: "POST", body: { email, password } }),
  me: () => json<{ success: true; user: AdminUser }>("/auth"),
  register: (body: { name: string; email: string; password: string; role: Role }) =>
    json<{ success: true; user: AdminUser; message: string }>("/auth/register", { method: "POST", body }),
  deactivateSelf: () => json<{ success: true; message: string }>("/auth/delete", { method: "DELETE" }),

  // ── Applications ──────────────────────────────────────
  listApplications: ({ all, ...p }: ListApplicationsParams) =>
    json<Paginated & { applications: ApplicationListItem[] }>("/applications", {
      query: { ...p, all: all ? 1 : undefined },
    }),
  getApplication: (id: string) =>
    json<{ application: ApplicationDetail; bankVerification: BankVerification | null; auditLog: AuditEntry[] }>(
      `/applications/${encodeURIComponent(id)}`,
    ),
  updateApplication: (id: string, body: Record<string, unknown>) =>
    json<{ success: true; message: string }>(`/applications/${encodeURIComponent(id)}`, { method: "PATCH", body }),
  deleteApplication: (id: string) =>
    json<{ success: true; message: string }>(`/applications/${encodeURIComponent(id)}`, { method: "DELETE" }),
  revealSensitive: (id: string) =>
    json<{ ssn: string | null; driverLicense: string | null; accountNumber: string | null }>(
      `/applications/${encodeURIComponent(id)}/reveal-sensitive`,
      { method: "POST" },
    ),
  downloadAgreement: (id: string) =>
    download(`/applications/${encodeURIComponent(id)}/download-loan-agreement`, `loan-agreement-${id}.pdf`),
  exportApplications: () => download("/export-applications", "applications.csv"),

  // ── Dashboard ─────────────────────────────────────────
  stats: () => json<{ stats: Stats }>("/stats"),
  analytics: (range: AnalyticsRange) => json<{ analytics: Analytics }>("/analytics", { query: { range } }),

  // ── Users ─────────────────────────────────────────────
  listUsers: (p: { page?: number; limit?: number; search?: string; role?: string }) =>
    json<Paginated & { users: AdminUser[] }>("/users", { query: p }),
  deactivateUser: (id: string) => json<{ message: string }>(`/users/${id}/deactivate`, { method: "PUT" }),
  activateUser: (id: string) => json<{ message: string }>(`/users/${id}/activate`, { method: "PUT" }),

  // ── Messages ──────────────────────────────────────────
  listMessages: (p: { page?: number; limit?: number; search?: string }) =>
    json<Paginated & { messages: ContactMessage[] }>("/messages", { query: p }),
};
