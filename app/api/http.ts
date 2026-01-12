import AsyncStorage from "@react-native-async-storage/async-storage";

// Force IP as default in dev so first calls don’t hit the domain
const DEV_BASE_URL = "http://192.168.29.135:8080"; // no trailing /api here
const PROD_BASE_URL = "https://api.example.com";   // TODO: set for prod
const DEFAULT_BASE_URL = __DEV__ ? DEV_BASE_URL : PROD_BASE_URL;

const API_PREFIX = "/api";
const KEY_BASE_URL = "base_url";
const KEY_AUTH = "auth_token";
const KEY_TENANT = "tenant_id";
const KEY_CLINIC = "clinic_id";

const REQUEST_TIMEOUT_MS = 25000;

export async function getBaseUrl(): Promise<string> {
  const stored = await AsyncStorage.getItem(KEY_BASE_URL);
  return (stored || DEFAULT_BASE_URL).replace(/\/+$/, "");
}
export async function setBaseUrl(url: string) {
  await AsyncStorage.setItem(KEY_BASE_URL, url.replace(/\/+$/, ""));
}
export async function clearBaseUrl() {
  await AsyncStorage.removeItem(KEY_BASE_URL);
}

export async function getAuthToken() { return AsyncStorage.getItem(KEY_AUTH); }
export async function setAuthToken(token: string | null) {
  if (token) await AsyncStorage.setItem(KEY_AUTH, token);
  else await AsyncStorage.removeItem(KEY_AUTH);
}
export async function getTenant() { return AsyncStorage.getItem(KEY_TENANT); }
export async function setTenant(tenantId?: string) {
  if (tenantId) await AsyncStorage.setItem(KEY_TENANT, tenantId);
  else await AsyncStorage.removeItem(KEY_TENANT);
}
export async function setClinic(clinicId?: string) {
  if (clinicId) await AsyncStorage.setItem(KEY_CLINIC, clinicId);
  else await AsyncStorage.removeItem(KEY_CLINIC);
}

type HttpOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  headers?: Record<string, string>;
  body?: any;
  signal?: AbortSignal;
  responseType?: "json" | "blob";
  timeoutMs?: number;
};

// Guard against double /api
function normalizePath(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (p.startsWith("/api/")) return p;            // already prefixed
  return `${API_PREFIX}${p}`;
}

export async function http(path: string, options: HttpOptions = {}) {
  const baseUrl = await getBaseUrl();
  const token = await getAuthToken();
  const tenant = await getTenant();
  const clinic = await AsyncStorage.getItem(KEY_CLINIC);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (clinic) headers["X-Clinic-Id"] = clinic;

  const url = `${baseUrl}${normalizePath(path)}`;

  if (__DEV__) console.log("HTTP", options.method || "GET", url, { auth: token ? "yes" : "no", tenant, clinic });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);

  try {
    const resp = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal ?? controller.signal,
    });

    if (!resp.ok) {
      let message = `HTTP ${resp.status}`;
      try { const errJson = await resp.json(); message = errJson?.message || message; } catch {}
      const err: any = new Error(message);
      err.status = resp.status;
      throw err;
    }

    if (options.responseType === "blob") {
      const blob = await resp.blob();
      return { data: blob };
    }
    const data = await resp.json().catch(() => ({}));
    return { data };
  } finally {
    clearTimeout(timeout);
  }
}