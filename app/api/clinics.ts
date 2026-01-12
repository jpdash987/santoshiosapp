const API_BASE = "http://192.168.29.135:8080"; // same IP/port you use elsewhere

export interface Clinic {
  id: string;
  clinic: string;
  location: string;
  label: string;
  scheduleLabel: string;
  ruleType: string;
  weekdays?: string;
}

export async function getClinics(location?: string): Promise<Clinic[]> {
  const params = location ? `?location=${encodeURIComponent(location)}` : "";
  const res = await fetch(`${API_BASE}/api/clinics${params}`, {
    method: "GET",
  });

  const text = await res.text();
  console.log("getClinics status", res.status);
  console.log("getClinics raw:", text);

  if (!res.ok) {
    throw new Error(text || `Failed to load clinics (${res.status})`);
  }

  if (!text) return [];
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : [];
}