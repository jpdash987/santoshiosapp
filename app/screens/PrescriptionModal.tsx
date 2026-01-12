import rxMobileApi, {
  PrescriptionLine,
  PrescriptionRequest
} from "@/app/api/rxPrescriptionMobile";
import { colors, radius, spacing, typography } from "@/app/theme/tokens";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import VoiceInput from "./VoiceInput";

export interface PrescriptionModalProps {
  visible: boolean;
  appointmentId?: string;
  patientName?: string;
  onClose: () => void;
}

interface MedForm {
  id: string;
  medicationName: string;
  dosage: string;
  durationDays: string; // string for TextInput
  instructions: string;
}

function blankMed(): MedForm {
  return {
    id: Math.random().toString(36).slice(2),
    medicationName: "",
    dosage: "",
    durationDays: "",
    instructions: ""
  };
}

const PrescriptionModal: React.FC<PrescriptionModalProps> = ({
  visible,
  appointmentId,
  patientName,
  onClose
}) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [diagnosis, setDiagnosis] = useState("");
  const [generalNotes, setGeneralNotes] = useState("");
  const [prescriptionId, setPrescriptionId] = useState<string | undefined>();
  const [meds, setMeds] = useState<MedForm[]>([blankMed()]);
  const [rxVisible, setRxVisible] = useState(false);
const [rxApptId, setRxApptId] = useState<string | undefined>();
const [rxPatientName, setRxPatientName] = useState<string | undefined>();

function openPrescription(apptId: string, patientName: string) {
  setRxApptId(apptId);
  setRxPatientName(patientName);
  setRxVisible(true);
}

  useEffect(() => {
    if (!visible || !appointmentId) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const rx = await rxMobileApi.fetchAppointmentPrescription(appointmentId);
        if (!active) return;
        setPrescriptionId(rx.prescriptionId);
        setDiagnosis(rx.diagnosis || "");
        setGeneralNotes(rx.generalNotes || "");
        if (rx.lines && rx.lines.length > 0) {
          setMeds(
            rx.lines.map<MedForm>((l: PrescriptionLine) => ({
              id: Math.random().toString(36).slice(2),
              medicationName: l.medicationName || "",
              dosage: l.dosage || "",
              durationDays: l.durationDays != null ? String(l.durationDays) : "",
              instructions: l.instructions || ""
            }))
          );
        } else {
          setMeds([blankMed()]);
        }
      } catch (e: any) {
        setError(e?.message || "Failed to load prescription");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [visible, appointmentId]);

  function addMed() {
    setMeds(m => [...m, blankMed()]);
  }

  function updateMed(id: string, patch: Partial<MedForm>) {
    setMeds(m => m.map(x => (x.id === id ? { ...x, ...patch } : x)));
  }

  function removeMed(id: string) {
    setMeds(m => (m.length === 1 ? m : m.filter(x => x.id !== id)));
  }

  async function save() {
    if (!appointmentId) {
      setError("Missing appointment ID");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload: PrescriptionRequest = {
        diagnosis: diagnosis || undefined,
        generalNotes: generalNotes || undefined,
        lines: meds
          .filter(m => m.medicationName.trim().length > 0)
          .map(m => ({
            medicationName: m.medicationName.trim(),
            dosage: m.dosage.trim() || undefined,
            durationDays: m.durationDays ? Number(m.durationDays) : undefined,
            instructions: m.instructions.trim() || undefined
          }))
      };
      const saved = await rxMobileApi.upsertAppointmentPrescription(appointmentId, payload);
      setPrescriptionId(saved.prescriptionId);
      onClose(); // close on save
    } catch (e: any) {
      setError(e?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function openPdf() {
    if (prescriptionId) {
      const url = rxMobileApi.buildPdfUrlForPrescription(prescriptionId);
      console.log("PDF URL (prescription):", url);
    } else if (appointmentId) {
      const url = rxMobileApi.buildPdfUrlForAppointment(appointmentId);
      console.log("PDF URL (appointment):", url);
    }
  }

  // Dark theme palette to match your website design
  const DARK_BG = "#1F2123";       // modal background
  const PANEL_BG = "#25282B";      // section panel
  const INPUT_BG = "#1F2123";      // inputs
  const BORDER = "#3A3D40";        // subtle borders
  const TEXT = "#F3F4F6";          // main text
  const TEXT_MUTED = "#9CA3AF";    // muted text
  const PLACEHOLDER = "#6B7280";   // placeholder

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: DARK_BG, borderColor: BORDER }]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: TEXT }]}>Prescription</Text>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: PANEL_BG }]}>
              <Text style={[styles.closeTxt, { color: TEXT }]}>×</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingBottom: spacing.l }}>
            {/* Meta chips */}
            <View style={chipStyles.chipRow}>
              <MetaChip label="Patient" value={patientName || "—"} />
              <MetaChip label="Appt ID" value={appointmentId || "—"} />
              {prescriptionId ? <MetaChip label="Rx ID" value={prescriptionId} /> : null}
            </View>

            {loading && (
              <View style={styles.centerBlock}>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.loadingText, { color: TEXT_MUTED }]}>Loading prescription…</Text>
              </View>
            )}

            {!loading && error && (
              <Text style={[styles.errorText, { color: "#ff6b6b" }]}>{error}</Text>
            )}

            {!loading && (
              <>
                {/* Diagnosis panel */}
                <SectionPanel title="Diagnosis / Assessment" panelBg={PANEL_BG} border={BORDER}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginTop: -30 }}> 
     {/* Note: Adjust marginTop based on your SectionPanel padding to align it nicely */}
     <View style={{flex:1}}/> 
     <VoiceInput 
       onResult={(text) => setDiagnosis(prev => prev ? `${prev} ${text}` : text)} 
     />
  </View>
                  <DarkTextarea
                    value={diagnosis}
                    placeholder="Primary diagnosis, differential, assessment..."
                    onChangeText={setDiagnosis}
                    inputBg={INPUT_BG}
                    border={BORDER}
                    textColor={TEXT}
                    placeholderColor={PLACEHOLDER}
                  />
                </SectionPanel>

                {/* Medications header with + Add */}
                <SectionPanel
                  title="Medications"
                  panelBg={PANEL_BG}
                  border={BORDER}
                  rightButton="+ Add Medication"
                  onRightPress={addMed}
                />

                {/* Medication blocks */}
                {meds.map((m, idx) => (
                  <SectionPanel key={m.id} title={`Medication #${idx + 1}`} panelBg={PANEL_BG} border={BORDER}>
                    <View style={panelStyles.rowWrap}>
                      <Field label="Name" labelColor={TEXT_MUTED}>
                        <DarkInput
                          value={m.medicationName}
                          placeholder="Medication"
                          onChangeText={v => updateMed(m.id, { medicationName: v })}
                          inputBg={INPUT_BG}
                          border={BORDER}
                          textColor={TEXT}
                          placeholderColor={PLACEHOLDER}
                        />
                      </Field>
                      <Field label="Dosage" labelColor={TEXT_MUTED}>
                        <DarkInput
                          value={m.dosage}
                          placeholder="500mg"
                          onChangeText={v => updateMed(m.id, { dosage: v })}
                          inputBg={INPUT_BG}
                          border={BORDER}
                          textColor={TEXT}
                          placeholderColor={PLACEHOLDER}
                        />
                      </Field>
                      <Field label="Days" labelColor={TEXT_MUTED}>
                        <DarkInput
                          value={m.durationDays}
                          placeholder="5"
                          keyboardType="number-pad"
                          onChangeText={v => updateMed(m.id, { durationDays: v })}
                          inputBg={INPUT_BG}
                          border={BORDER}
                          textColor={TEXT}
                          placeholderColor={PLACEHOLDER}
                        />
                      </Field>
                    </View>

                    <Field label="Instructions" labelColor={TEXT_MUTED}>
                      <DarkTextarea
                        value={m.instructions}
                        placeholder="Take after meals..."
                        onChangeText={v => updateMed(m.id, { instructions: v })}
                        inputBg={INPUT_BG}
                        border={BORDER}
                        textColor={TEXT}
                        placeholderColor={PLACEHOLDER}
                      />
                    </Field>

                    {meds.length > 1 && (
                      <View style={panelStyles.footerRow}>
                        <Pressable onPress={() => removeMed(m.id)} style={panelStyles.deleteBadge}>
                          <Text style={{ color: "#ff6b6b", fontWeight: "700" }}>Delete</Text>
                        </Pressable>
                      </View>
                    )}
                  </SectionPanel>
                ))}

                {/* Add medication button (inline, if you prefer both header and inline) */}
                <Pressable onPress={addMed} style={[panelStyles.addBtn, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
                  <Text style={{ color: TEXT, fontWeight: "600" }}>+ Add Medication</Text>
                </Pressable>

                {/* General Notes */}
                <SectionPanel title="General Notes" panelBg={PANEL_BG} border={BORDER}>
                  <DarkTextarea
                    value={generalNotes}
                    placeholder="Diet / Lifestyle / Follow-up instructions..."
                    onChangeText={setGeneralNotes}
                    inputBg={INPUT_BG}
                    border={BORDER}
                    textColor={TEXT}
                    placeholderColor={PLACEHOLDER}
                  />
                </SectionPanel>
              </>
            )}
          </ScrollView>

          {/* Actions */}
          <View style={styles.actionRow}>
            <DarkButton label="Cancel" onPress={onClose} />
            <DarkButton label="PDF" onPress={openPdf} />
            <DarkButton
              label={saving ? "Saving…" : "Save"}
              onPress={save}
              variant="primary"
              disabled={saving || loading || !appointmentId}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

/* ---------- Dark UI primitives ---------- */

const Field: React.FC<{
  label: string;
  labelColor: string;
  children: React.ReactNode;
}> = ({ label, labelColor, children }) => (
  <View style={{ flex: 1, minWidth: "46%" }}>
    <Text style={[primitiveStyles.fieldLabel, { color: labelColor }]}>{label}</Text>
    {children}
  </View>
);

const DarkInput: React.FC<
  React.ComponentProps<typeof TextInput> & {
    inputBg: string;
    border: string;
    textColor: string;
    placeholderColor: string;
  }
> = ({ inputBg, border, textColor, placeholderColor, style, ...rest }) => (
  <TextInput
    {...rest}
    placeholderTextColor={placeholderColor}
    style={[
      primitiveStyles.input,
      { backgroundColor: inputBg, borderColor: border, color: textColor },
      style
    ]}
  />
);

const DarkTextarea: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  inputBg: string;
  border: string;
  textColor: string;
  placeholderColor: string;
}> = ({ value, onChangeText, placeholder, inputBg, border, textColor, placeholderColor }) => (
  <TextInput
    multiline
    value={value}
    onChangeText={onChangeText}
    placeholder={placeholder}
    placeholderTextColor={placeholderColor}
    style={[primitiveStyles.textarea, { backgroundColor: inputBg, borderColor: border, color: textColor }]}
    textAlignVertical="top"
  />
);

const MetaChip: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={chipStyles.chip}>
    <Text style={chipStyles.chipLabel}>{label}</Text>
    <Text style={chipStyles.chipValue} numberOfLines={1}>
      {value}
    </Text>
  </View>
);

const SectionPanel: React.FC<{
  title?: string;
  rightButton?: string;
  onRightPress?: () => void;
  children?: React.ReactNode;
  panelBg: string;
  border: string;
}> = ({ title, rightButton, onRightPress, children, panelBg, border }) => (
  <View style={[panelStyles.panel, { backgroundColor: panelBg, borderColor: border }]}>
    {(title || rightButton) && (
      <View style={panelStyles.panelHeader}>
        {title ? <Text style={panelStyles.panelTitle}>{title}</Text> : <View />}
        {rightButton ? (
          <Pressable onPress={onRightPress} style={[panelStyles.addBtn, { backgroundColor: "#1F2123", borderColor: border }]}>
            <Text style={panelStyles.addBtnTxt}>{rightButton}</Text>
          </Pressable>
        ) : null}
      </View>
    )}
    {children}
  </View>
);

const DarkButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "ghost" | "primary";
}> = ({ label, onPress, disabled, variant = "ghost" }) => (
  <Pressable
    disabled={disabled}
    onPress={onPress}
    style={[
      actionStyles.btn,
      variant === "primary" && actionStyles.primary,
      disabled && { opacity: 0.5 }
    ]}
  >
    <Text style={[actionStyles.btnText, variant === "primary" && { color: "#fff", fontWeight: "700" }]}>{label}</Text>
  </Pressable>
);

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    paddingHorizontal: spacing.l
  },
  card: {
    borderRadius: radius.xl,
    padding: spacing.m,
    maxHeight: "92%",
    borderWidth: 1
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.s
  },
  title: { ...typography.h2 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center"
  },
  closeTxt: { fontSize: 22, fontWeight: "600" },
  centerBlock: { alignItems: "center", paddingVertical: spacing.m },
  loadingText: { marginTop: 6 },
  errorText: { fontWeight: "600", marginBottom: spacing.m },

  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.s,
    marginTop: spacing.m
  }
});

const chipStyles = StyleSheet.create({
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.s,
    marginBottom: spacing.m
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: "#25282B",
    borderWidth: 1,
    borderColor: "#3A3D40",
    maxWidth: "100%"
  },
  chipLabel: { color: "#9CA3AF", fontSize: 12, marginRight: 6, fontWeight: "600" },
  chipValue: { color: "#F3F4F6", fontSize: 12, fontWeight: "600", flexShrink: 1 }
});

const primitiveStyles = StyleSheet.create({
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.s,
    paddingVertical: 10,
    fontSize: 14
  },
  textarea: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.s,
    paddingVertical: spacing.s,
    fontSize: 14,
    minHeight: 100
  }
});

const panelStyles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.m,
    marginBottom: spacing.m
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.s
  },
  panelTitle: {
    color: "#E5E7EB",
    fontWeight: "700",
    fontSize: 14
  },
  addBtn: {
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1
  },
  addBtnTxt: { color: "#E5E7EB", fontWeight: "600", fontSize: 12 },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.m
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: spacing.s
  },
  deleteBadge: {
    paddingHorizontal: spacing.s,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "#2F2222",
    borderWidth: 1,
    borderColor: "#5A2A2A"
  }
});

const actionStyles = StyleSheet.create({
  btn: {
    paddingHorizontal: spacing.m,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: "#25282B",
    borderWidth: 1,
    borderColor: "#3A3D40"
  },
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  btnText: {
    color: "#E5E7EB",
    fontWeight: "600",
    fontSize: 13
  }
});

export default PrescriptionModal;