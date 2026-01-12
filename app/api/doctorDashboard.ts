import { http } from "@/app/api/http";

export type DoctorAppointment = {
  id: string;
  appointmentId: string;
  clinicId?: string;
  clinicName?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  patientName: string;
  patientGender?: string;
  patientMobile?: string;
  patientCity?: string;
  patientDistrict?: string;
  patientState?: string;
  patientUserId?: string;
  status?: string;
  visitType?: string;
  gender?: string;
  age?: number;
  _raw?: any;
};

export type DoctorMe = {
  id: string;
  name: string;
  mobile?: string;
  role?: string;
};

export type ClinicUI = {
  id: string;
  name: string;
  location?: string;
  doctorClinicId?: string;
};

// RN-safe UUID fallback
function randomId() {
  // @ts-ignore
  const c = global?.crypto;
  // @ts-ignore
  if (c?.randomUUID) return c.randomUUID();
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function normalizeAppointment(raw: any): DoctorAppointment {
  const appointmentId: string = raw?.appointmentId || raw?.id || raw?.uuid || randomId();
  return {
    id: appointmentId,
    appointmentId,
    clinicId: raw?.clinicId,
    clinicName: raw?.clinicName,
    date: raw?.date,
    startTime: raw?.startTime,
    endTime: raw?.endTime,
    patientName: raw?.patientName || "Unknown",
    patientGender: raw?.patientGender,
    gender: raw?.patientGender,
    patientMobile: raw?.patientMobile,
    patientCity: raw?.patientCity,
    patientDistrict: raw?.patientDistrict,
    patientState: raw?.patientState,
    patientUserId: raw?.patientUserId,
    status: raw?.status,
    visitType: raw?.visitType,
    age: raw?.age,
    _raw: raw,
  };
}

export async function getDoctorMe(): Promise<DoctorMe | null> {
  try {
    const { data } = await http("/doctor/me", { method: "GET" });
    return data as DoctorMe;
  } catch {
    return null;
  }
}

/**
  Load clinics from public endpoint.
  Backend sample:
  [
    {
      "id": "f9c3a6d4-9b7e-44f1-81c2-7de314aa9fc0",
      "clinic": "Apollo Diagnostics",
      "location": "belda",
      "scheduleLabel": "",
      "doctorId": "6a8a5a7e-1b2c-4d4e-9fa3-2e2e9b8f1c22",
      "doctorClinicId": "71fb2384-58c6-4a7f-8833-90e43b36bf21"
    },
    ...
  ]
*/
export async function getDoctorClinics(locationId?: string): Promise<ClinicUI[]> {
  // locationId ignored for public list, keep signature compatible
  try {
    const { data } = await http("/public/clinics", { method: "GET" }); // path WITHOUT /api
    if (!Array.isArray(data)) {
      if (__DEV__) console.log("getDoctorClinics: Non-array response", data);
      return [];
    }
    const mapped: ClinicUI[] = data.map((c: any, idx: number) => ({
      id: String(c?.id || c?.doctorClinicId || `fallback-${idx}`),
      name: String(c?.clinic || c?.name || "").trim(),
      location: c?.location || "",
      doctorClinicId: c?.doctorClinicId || "",
    })).filter(c => c.name.length > 0);

    if (__DEV__) console.log("getDoctorClinics: mapped clinics", mapped);
    return mapped;
  } catch (e: any) {
    if (__DEV__) console.log("getDoctorClinics ERROR:", e?.message || e);
    // Optional fallback: try authenticated doctor clinics endpoint
    try {
      const fallbackUrl = locationId
        ? `/doctor/clinics?locationId=${encodeURIComponent(locationId)}`
        : `/doctor/clinics`;
      const { data: fallback } = await http(fallbackUrl, { method: "GET" });
      if (Array.isArray(fallback)) {
        const mappedFallback: ClinicUI[] = fallback.map((c: any, idx: number) => ({
          id: String(c?.id || `fallback-doctor-${idx}`),
            // doctor endpoint uses dto.setName(c.getName())
          name: String(c?.name || "").trim(),
          location: c?.address || "",
          doctorClinicId: "", // not provided
        })).filter(c => c.name.length > 0);
        if (__DEV__) console.log("getDoctorClinics: fallback mapped clinics", mappedFallback);
        return mappedFallback;
      }
    } catch {}
    return [];
  }
}

export async function getTodayAppointments(date?: string): Promise<DoctorAppointment[]> {
  try {
    const url = date ? `/doctor/dashboard/today?date=${encodeURIComponent(date)}` : `/doctor/dashboard/today`;
    const { data } = await http(url, { method: "GET" });
    return Array.isArray(data) ? data.map(normalizeAppointment) : [];
  } catch {
    return [];
  }
}

/**
 * Backend-compatible search:
 * - date optional (YYYY-MM-DD)
 * - clinicName optional (string)
 * - district optional (string)
 * Only include provided params; do not send empty strings.
 */
export async function searchAppointments(params: { date?: string; clinicName?: string; district?: string }): Promise<DoctorAppointment[]> {
  const qs = new URLSearchParams();
  if (params.date) qs.set("date", params.date);
  if (params.clinicName) qs.set("clinicName", params.clinicName);
  if (params.district) qs.set("district", params.district);
  const url = `/doctor/appointments${qs.toString() ? `?${qs.toString()}` : ""}`;
  try {
    const { data } = await http(url, { method: "GET" });
    return Array.isArray(data) ? data.map(normalizeAppointment) : [];
  } catch {
    return [];
  }
}

// Kept for compatibility with existing imports; not needed when filtering by clinicName
export async function setTenantContext(_: { tenantId?: string; clinicId?: string }) {
  // no-op
}
export const setTeantContext = setTenantContext;