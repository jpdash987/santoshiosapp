import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE = "http://192.168.29.135:8080";

export interface PatientRecord {
  id: number;
  patientName: string;
  appointmentTimeISO: string;
  locationId: number | string;
  locationName: string;
  type: string;
  status: string;
  notes?: string;
}

export interface PatientRecordQuery {
  date?: string;          // 'YYYY-MM-DD'
  locationId?: number;    // numeric id (stringified to send)
  clinicId?: string;      // optional, if you want to filter by clinic id
}

async function doctorHeaders(): Promise<HeadersInit> {
  const token = await AsyncStorage.getItem("doctorToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * RN version of web fetchPatientRecords.
 * Uses JWT Authorization header and hits /api/appointments.
 */
export async function fetchPatientRecords(
  q: PatientRecordQuery
): Promise<PatientRecord[]> {
  const params = new URLSearchParams();
  if (q.date) params.set("date", q.date);
  if (q.locationId != null) params.set("locationId", String(q.locationId));
  if (q.clinicId) params.set("clinicId", q.clinicId);

  const headers = await doctorHeaders();

  const res = await fetch(
    `${API_BASE}/api/appointments?${params.toString()}`,
    {
      method: "GET",
      headers,
    }
  );

  console.log("patient-records status", res.status);
  const text = await res.text();
  console.log("patient-records raw:", text);

  if (!res.ok) {
    throw new Error(
      text || `Failed to load patient records (${res.status})`
    );
  }

  if (!text) return [];
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : [];
}