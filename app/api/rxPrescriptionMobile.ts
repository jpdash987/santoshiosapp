import { http } from "@/app/api/http";

/* ===== UI Types ===== */
export interface PrescriptionLine {
  id?: string;
  medicationName?: string;
  dosage?: string;
  durationDays?: number;
  instructions?: string;
  route?: string;
  frequency?: string;
  allowRefills?: boolean;
  refills?: number;
}

export interface PrescriptionResponse {
  weight?: string;
  bloodPressure?: string;
  nextVisit?: string;
  prescriptionId?: string;
  appointmentId: string;
  patientUserId?: string;
  doctorId?: string;
  diagnosis?: string;
  generalNotes?: string;
  exists?: boolean;
  lines: PrescriptionLine[];
}

export interface PrescriptionRequest {
  diagnosis?: string;
  generalNotes?: string;
  lines: Array<{
    medicationName: string;
    dosage?: string;
    durationDays?: number;
    instructions?: string;
    route?: string;
    frequency?: string;
    allowRefills?: boolean;
    refills?: number;
  }>;
}

/* ===== Backend DTO Types ===== */
interface BackendPrescriptionResponse {
  prescriptionId?: string;
  appointmentId: string;
  patientUserId?: string;
  doctorId?: string;
  diagnosis?: string;
  notes?: string;
  exists?: boolean;
  items: Array<BackendPrescriptionItemDto>;
}

interface BackendPrescriptionItemDto {
  medicineName: string;
  dosage?: string;
  duration?: string;
  instructions?: string;
}

interface BackendPrescriptionRequest {
  diagnosis?: string;
  notes?: string;
  items: Array<{
    medicineName: string;
    dosage?: string;
    duration?: string;
    instructions?: string;
  }>;
}

/* ===== Local Helpers ===== */
function uid(): string {
  // Simple collision-resistant enough for client-side keys
  return (
    Math.random().toString(36).slice(2) +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2)
  );
}

function parseDurationToNumber(d?: string): number | undefined {
  if (!d) return undefined;
  const cleaned = d.replace(/[^0-9]/g, "");
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

function orUndef(v?: string): string | undefined {
  if (v == null) return undefined;
  const t = v.trim();
  return t ? t : undefined;
}

/* ===== Mapping ===== */
function mapItemToLine(i: BackendPrescriptionItemDto): PrescriptionLine {
  return {
    id: uid(),
    medicationName: i.medicineName,
    dosage: i.dosage,
    instructions: i.instructions,
    durationDays: parseDurationToNumber(i.duration),
  };
}

function mapLineToItem(l: {
  medicationName: string;
  dosage?: string;
  durationDays?: number;
  instructions?: string;
}): BackendPrescriptionItemDto {
  return {
    medicineName: l.medicationName.trim(),
    dosage: orUndef(l.dosage),
    duration:
      l.durationDays != null && Number.isFinite(l.durationDays)
        ? String(l.durationDays)
        : undefined,
    instructions: orUndef(l.instructions),
  };
}

function mapBackendToUi(resp: BackendPrescriptionResponse): PrescriptionResponse {
  return {
    prescriptionId: resp.prescriptionId,
    appointmentId: resp.appointmentId?? resp.appointmentId, // safeguard if typo
    patientUserId: resp.patientUserId,
    doctorId: resp.doctorId,
    diagnosis: resp.diagnosis,
    generalNotes: resp.notes ?? undefined,
    exists: resp.exists,
    lines: (resp.items || []).map(mapItemToLine),
  };
}

function mapUiToBackend(req: PrescriptionRequest): BackendPrescriptionRequest {
  return {
    diagnosis: orUndef(req.diagnosis),
    notes: orUndef(req.generalNotes),
    items: (req.lines || [])
      .filter(l => l.medicationName && l.medicationName.trim().length > 0)
      .map(mapLineToItem),
  };
}

/* ===== API Calls =====
   NOTE: Your http(...) appears fetch-like (since data property caused TS errors).
   We treat the return as a Response and parse JSON ourselves.
*/
async function parseJson(resp: any): Promise<any> {
  // If your http wrapper already returns { data }, keep that shape.
  if (resp && typeof resp === "object" && "data" in resp) return resp.data;
  if (resp && typeof resp.json === "function") return resp.json();
  return resp;
}

export async function fetchAppointmentPrescription(appointmentId: string) {
  const resp = await http(`/doctor/appointments/${appointmentId}/prescription`, {
    method: "GET",
  });
  const data = await parseJson(resp);
  return mapBackendToUi(data);
}

export async function upsertAppointmentPrescription(
  appointmentId: string,
  payload: PrescriptionRequest
) {
  const hasDiagnosis = !!payload.diagnosis?.trim();
  const hasNotes = !!payload.generalNotes?.trim();
  const validItems = payload.lines.filter(
    l => l.medicationName && l.medicationName.trim().length > 0
  );
  if (!hasDiagnosis && !hasNotes && validItems.length === 0) {
    throw new Error("Add at least one medication, diagnosis, or notes.");
  }
  if (payload.lines.some(l => !l.medicationName || !l.medicationName.trim())) {
    throw new Error("Medicine name is required for each item.");
  }

  const bodyDto = mapUiToBackend(payload);
  const resp = await http(`/doctor/appointments/${appointmentId}/prescription`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bodyDto),
  });
  const data = await parseJson(resp);
  return mapBackendToUi(data);
}

/* ===== PDF URLs (consumer will open via WebView or Linking) ===== */
export function buildPdfUrlForAppointment(appointmentId: string) {
  return `/doctor/appointments/${appointmentId}/prescription/pdf`;
}
export function buildPdfUrlForPrescription(prescriptionId: string) {
  return `/doctor/prescriptions/${prescriptionId}/pdf`;
}

const rxMobileApi = {
  fetchAppointmentPrescription,
  upsertAppointmentPrescription,
  buildPdfUrlForAppointment,
  buildPdfUrlForPrescription,
};

export default rxMobileApi;