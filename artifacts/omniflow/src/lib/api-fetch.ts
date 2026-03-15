const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem("omniflow_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<any> {
  const { headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...getAuthHeaders(),
    ...(extraHeaders as Record<string, string> ?? {}),
  };
  if (rest.body && typeof rest.body === "string" && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const r = await fetch(`${BASE}${path}`, { ...rest, headers });
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }));
    throw new Error(err?.error ?? r.statusText);
  }
  if (r.status === 204) return null;
  return r.json();
}
