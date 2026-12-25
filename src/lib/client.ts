"use client";

/** JSON fetch helper for client components; throws Error(message) on non-2xx. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    const here = location.pathname + location.search;
    location.assign(`${here.startsWith("/admin") ? "/admin/login" : "/login"}?expired=1&next=${encodeURIComponent(here)}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}
