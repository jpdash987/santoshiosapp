export type ResolveTenantResponse = { baseUrl: string; tenantId: string };

// Use your LAN IP for dev so the phone reaches your machine
const RESOLVER_ORIGIN = __DEV__ ? "http://192.168.29.135:8080" : "https://your-api-host.example.com";

export async function resolveTenantByMobile(mobileRaw: string): Promise<ResolveTenantResponse> {
  const mobile = (mobileRaw || "").replace(/\D/g, "");
  if (!mobile) throw new Error("Mobile is required");

  const url = `${RESOLVER_ORIGIN}/api/public/resolve-tenant?mobile=${encodeURIComponent(mobile)}`;
  const res = await fetch(url);
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); msg = j?.message || msg; } catch {}
    throw new Error(msg);
  }
  const json = (await res.json()) as ResolveTenantResponse;
  if (!json.baseUrl || !json.tenantId) throw new Error("Invalid resolver response");
  return json;
}