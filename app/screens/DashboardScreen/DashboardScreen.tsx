import {
  DoctorAppointment,
  getDoctorClinics,
  getDoctorMe,
  getTodayAppointments,
  searchAppointments,
} from "@/app/api/doctorDashboard";

import { colors, radius, spacing, typography } from "@/app/theme/tokens";
import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Calendar, DateObject } from "react-native-calendars";
import { SafeAreaView } from "react-native-safe-area-context";
import PrescriptionModal from "../PrescriptionModal";

/* Helpers */
function formatDateLabel(d: Date) {
  return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "2-digit" });
}
function toApiDate(d: Date) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function fromISO(iso: string) {
  const [y, m, d] = iso.split("-").map((v) => parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}
function toISO(d: Date) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function statusColor(s?: string) {
  const v = String(s || "").toUpperCase();
  if (v.includes("COMPLETE") || v === "DONE" || v === "CLOSED") return colors.success;
  if (v.includes("PEND") || v.includes("BOOK") || v.includes("CONFIRM")) return colors.warning;
  return colors.muted;
}

/* Component */
export default function DashboardScreen() {
  const nav = useNavigation<any>();

  const [loading, setLoading] = useState(true);
  const [meName, setMeName] = useState<string>("Doctor’s Portal");
  const [search, setSearch] = useState("");
  const [today, setToday] = useState<Date>(new Date());
  const [showCalendarPopover, setShowCalendarPopover] = useState(false);

  const [clinics, setClinics] = useState<Array<{ id: string; name?: string }>>([]);
  const [selectedClinicName, setSelectedClinicName] = useState<string | undefined>(undefined);

  const [todayList, setTodayList] = useState<DoctorAppointment[]>([]);
  const [calendarList, setCalendarList] = useState<DoctorAppointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [clinicModalOpen, setClinicModalOpen] = useState(false);

  // Bottom dock tabs: 'home' shows Today + metrics; 'filter' shows only My Calendar
  const [activeTab, setActiveTab] = useState<"home" | "filter">("home");

  // Search bar visibility is controlled from the bottom Search button
  const [searchVisible, setSearchVisible] = useState(false);
  const searchRef = useRef<TextInput>(null);

  // Prescription modal state + opener
  const [rxVisible, setRxVisible] = useState(false);
  const [rxApptId, setRxApptId] = useState<string | undefined>();
  const [rxPatientName, setRxPatientName] = useState<string | undefined>();
  function openPrescription(apptId: string, patientName: string) {
    setRxApptId(apptId);
    setRxPatientName(patientName);
    setRxVisible(true);
  }

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [me, clinicsResp, todayResp] = await Promise.all([
          getDoctorMe(),
          getDoctorClinics(),
          getTodayAppointments(),
        ]);
        if (!mounted) return;
        setMeName(me?.name ? `${me.name}` : "Doctor’s Portal");
        setClinics(clinicsResp || []);
        setTodayList(todayResp || []);
        const init = await searchAppointments({ date: toApiDate(new Date()) });
        if (!mounted) return;
        setCalendarList(init || []);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const list = await searchAppointments({
        date: toApiDate(today),
        clinicName: selectedClinicName || undefined,
      });
      setCalendarList(list || []);
    }, Platform.OS === "ios" ? 300 : 0);
  return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [today, selectedClinicName]);

  async function refreshAll() {
    setRefreshing(true);
    try {
      const [tResp, cResp] = await Promise.all([
        getTodayAppointments(),
        searchAppointments({ date: toApiDate(today), clinicName: selectedClinicName || undefined }),
      ]);
      setTodayList(tResp || []);
      setCalendarList(cResp || []);
    } finally {
      setRefreshing(false);
    }
  }

  const metrics = useMemo(() => {
    const total = todayList.length;
    const completed = todayList.filter((a) => {
      const s = String(a.status || "").toUpperCase();
      return s.includes("COMPLETE") || s === "DONE" || s === "CLOSED";
    }).length;
    const pending = todayList.filter((a) => {
      const s = String(a.status || "").toUpperCase();
      return s.includes("PEND") || s.includes("BOOK") || s.includes("CONFIRM");
    }).length;
    return { total, pending, completed };
  }, [todayList]);

  const filteredToday = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return todayList;
    return todayList.filter((a) => (a.patientName || "").toLowerCase().includes(q));
  }, [todayList, search]);

  function onSelectCalendarDay(day: DateObject) {
    const next = fromISO(day.dateString);
    setToday(next);
    setShowCalendarPopover(false);
  }

  function AppointmentRow({ item }: { item: DoctorAppointment }) {
    return (
      <View style={styles.apptRow}>
        <View style={styles.avatarCircle}>
          <Text style={{ color: colors.white, fontWeight: "700" }}>
            {(item.patientName || "U").slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.apptName}>{item.patientName}</Text>
          <Text style={styles.apptSub}>
            {(item.gender || item.patientGender || "-")}/{item.age ?? "-"} • {item.clinicName || "—"}
          </Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: statusColor(item.status) }]}>
          <Text style={styles.statusPillText}>{String(item.status || "—").toUpperCase()}</Text>
        </View>
        <Pressable
          onPress={() => openPrescription(item.id, item.patientName || "Patient")}
          style={({ pressed }) => [styles.consultBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.consultBtnText}>Consult</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  const markedDates = {
    [toISO(today)]: {
      selected: true,
      selectedColor: colors.primary,
      selectedTextColor: colors.white,
    },
  };

  const showHome = activeTab === "home";

  // Bottom actions
  const onDockHome = () => {
    setActiveTab("home");
    setSearchVisible(false); // hide search bar by default on Home
  };
  const onDockFilter = () => {
    setActiveTab("filter"); // shows only My Calendar
    setSearchVisible(false);
  };
  const onDockSearch = () => {
    setActiveTab("home");
    setSearchVisible((v) => {
      const next = !v;
      if (!v) setTimeout(() => searchRef.current?.focus(), 0);
      return next;
    });
  };
  const onDockLogout = () => {
    try {
      // TODO: clear auth/session storage if you have it
    } finally {
      if (nav?.reset) {
        nav.reset({ index: 0, routes: [{ name: "Login" as any }] });
      } else {
        nav?.navigate?.("Login" as any);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header (Book button removed; just title) */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{meName || "Doctor’s Portal"}</Text>
      </View>

      {/* Search (Home only, and only when searchVisible) */}
      {showHome && searchVisible && (
        <View style={styles.searchWrap}>
          <Text style={styles.searchIcon}>🔎</Text>
          <TextInput
            ref={searchRef}
            placeholder="Search Patients Name"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            returnKeyType="search"
          />
        </View>
      )}

      {/* Metrics (Home only) */}
      {showHome && (
        <View style={styles.metricsRow}>
          <View style={[styles.metricCard, { backgroundColor: colors.card, marginRight: spacing.m }]}>
            <Text style={styles.metricLabel}>Total Appointments</Text>
            <Text style={styles.metricValue}>{metrics.total}</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.card, marginRight: spacing.m }]}>
            <Text style={styles.metricLabel}>Pending Appointments</Text>
            <Text style={styles.metricValue}>{metrics.pending}</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.card }]}>
            <Text style={styles.metricLabel}>Completed Appointments</Text>
            <Text style={styles.metricValue}>{metrics.completed}</Text>
          </View>
        </View>
      )}

      {/* Today's Appointments (Home only) */}
      {showHome && (
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today’s Appointments</Text>
          </View>
          {filteredToday.length === 0 ? (
            <Text style={styles.emptyText}>No appointments today.</Text>
          ) : (
            <FlatList
              data={filteredToday}
              keyExtractor={(it) => it.id}
              renderItem={AppointmentRow}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              refreshing={refreshing}
              onRefresh={refreshAll}
            />
          )}
        </View>
      )}

      {/* My Calendar (Filter tab only) */}
      {activeTab === "filter" && (
        <View style={styles.calendarCard}>
          <View style={[styles.sectionHeader, { marginBottom: spacing.s }]}>
            <Text style={styles.sectionTitle}>My Calendar</Text>
          </View>

          {/* Filters row: dropdown (modal) + date */}
          <View style={styles.filtersRow}>
            <Pressable style={styles.dropdownButton} onPress={() => setClinicModalOpen(true)}>
              <Text style={styles.dropdownButtonText}>
                {selectedClinicName ? selectedClinicName : "All Clinics"}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </Pressable>

            <Pressable style={styles.datePill} onPress={() => setShowCalendarPopover(true)}>
              <Text style={styles.datePillText}>{formatDateLabel(today)}</Text>
            </Pressable>
          </View>

          {/* Calendar list */}
          {calendarList.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.text }]}>No appointments for selected filters.</Text>
          ) : (
            <FlatList
              data={calendarList}
              keyExtractor={(it) => it.id + "_cal"}
              renderItem={AppointmentRow}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            />
          )}
        </View>
      )}

      {/* Popover calendar modal (grid month view) */}
      <Modal
        transparent
        animationType="fade"
        visible={showCalendarPopover}
        onRequestClose={() => setShowCalendarPopover(false)}
      >
        <View style={styles.popoverBackdrop}>
          <View style={styles.popoverCard}>
            <Calendar
              initialDate={toISO(today)}
              onDayPress={onSelectCalendarDay}
              markedDates={markedDates}
              enableSwipeMonths={true}
              theme={{
                calendarBackground: colors.white,
                dayTextColor: colors.text,
                monthTextColor: colors.text,
                textMonthFontWeight: "700",
                todayTextColor: colors.primary,
                selectedDayBackgroundColor: colors.primary,
                selectedDayTextColor: colors.white,
                arrowColor: colors.primary,
              }}
            />
            <View style={styles.popoverActions}>
              <Pressable
                style={[styles.popoverBtn, { backgroundColor: colors.card }]}
                onPress={() => setShowCalendarPopover(false)}
              >
                <Text style={[styles.popoverBtnText, { color: colors.text }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.popoverBtn, { backgroundColor: colors.primary }]}
                onPress={() => setShowCalendarPopover(false)}
              >
                <Text style={[styles.popoverBtnText, { color: colors.white }]}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Clinic selection modal */}
      <Modal
        transparent
        animationType="fade"
        visible={clinicModalOpen}
        onRequestClose={() => setClinicModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Clinic</Text>

            <Pressable
              style={[styles.modalItem, !selectedClinicName && styles.modalItemActive]}
              onPress={() => {
                setSelectedClinicName(undefined);
                setClinicModalOpen(false);
              }}
            >
              <Text style={[styles.modalItemText, !selectedClinicName && styles.modalItemTextActive]}>
                All Clinics
              </Text>
            </Pressable>

            <FlatList
              data={clinics}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.modalItem, selectedClinicName === item.name && styles.modalItemActive]}
                  onPress={() => {
                    setSelectedClinicName(item.name || undefined);
                    setClinicModalOpen(false);
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.modalItemText, selectedClinicName === item.name && styles.modalItemTextActive]}
                  >
                    {item.name || "Clinic"}
                  </Text>
                </Pressable>
              )}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            />

            <Pressable style={styles.modalClose} onPress={() => setClinicModalOpen(false)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Prescription Modal: render once at screen root, controlled by state */}
      <PrescriptionModal
        visible={rxVisible && !!rxApptId}
        appointmentId={rxApptId}
        patientName={rxPatientName}
        onClose={() => setRxVisible(false)}
      />

      {/* Bottom dock: Home, Filter, Search, Logout (Book removed) */}
      <View style={styles.bottomDock}>
        <Pressable
          onPress={onDockHome}
          style={[styles.dockBtn, activeTab === "home" && styles.dockBtnActive]}
        >
          <Text style={[styles.dockIcon, activeTab === "home" && styles.dockIconActive]}>🏠</Text>
          <Text style={[styles.dockLabel, activeTab === "home" && styles.dockIconActive]}>Home</Text>
        </Pressable>

        <Pressable
          onPress={onDockFilter}
          style={[styles.dockBtn, activeTab === "filter" && styles.dockBtnActive]}
        >
          <Text style={[styles.dockIcon, activeTab === "filter" && styles.dockIconActive]}>⚙️</Text>
          <Text style={[styles.dockLabel, activeTab === "filter" && styles.dockIconActive]}>Filter</Text>
        </Pressable>

        <Pressable onPress={onDockSearch} style={styles.dockBtn}>
          <Text style={styles.dockIcon}>🔎</Text>
          <Text style={styles.dockLabel}>Search</Text>
        </Pressable>

        <Pressable onPress={onDockLogout} style={styles.dockBtn}>
          <Text style={styles.dockIcon}>🚪</Text>
          <Text style={styles.dockLabel}>Logout</Text>
        </Pressable>
      </View>
      
    </SafeAreaView>
  );
}

/* Styles */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white, paddingHorizontal: spacing.l, paddingTop: spacing.m },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.m,
  },
  headerTitle: { ...typography.h1, color: colors.primary },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    height: 44,
    paddingHorizontal: spacing.m,
    marginBottom: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: { fontSize: 16, marginRight: spacing.s },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },

  metricsRow: { flexDirection: "row", marginBottom: spacing.m },
  metricCard: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.m,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    backgroundColor: colors.card,
  },
  metricLabel: { color: colors.textMuted, marginBottom: 4 },
  metricValue: { ...typography.h1, color: colors.text },

  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.l,
  },

  calendarCard: {
    backgroundColor: colors.cardBlue,
    borderRadius: radius.xl,
    padding: spacing.m,
    borderWidth: 1.5,
    borderColor: "#C7D3E4",
    marginBottom: spacing.l,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.s,
  },
  sectionTitle: { ...typography.h2, color: colors.text },

  datePill: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
  },
  datePillText: { color: colors.white, fontWeight: "600" },

  filtersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.m,
    marginBottom: spacing.m,
  },

  dropdownButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#C7D3E4",
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    height: 44,
    paddingHorizontal: spacing.m,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  dropdownButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  dropdownChevron: {
    color: colors.text,
    fontSize: 14,
  },

  emptyText: { color: colors.text, paddingVertical: spacing.m },

  apptRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.m,
  },
  apptName: { fontWeight: "600", color: colors.text, marginBottom: 2 },
  apptSub: { color: colors.text, fontSize: 12 },

  statusPill: {
    paddingHorizontal: spacing.s,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusPillText: { color: colors.white, fontSize: 11, fontWeight: "700", letterSpacing: 0.4 },

  consultBtn: {
    backgroundColor: "#E7F6EF",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
  },
  consultBtnText: { color: colors.green, fontWeight: "700" },

  // Popover calendar modal
  popoverBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.l,
  },
  popoverCard: {
    width: 340,
    maxWidth: "95%",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  popoverActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.s,
    marginTop: spacing.s,
  },
  popoverBtn: {
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  popoverBtnText: {
    fontWeight: "700",
  },

  // Clinic modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.l,
  },
  modalCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.s,
  },
  modalItem: {
    paddingHorizontal: spacing.m,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalItemActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modalItemText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  modalItemTextActive: {
    color: colors.white,
  },
  modalClose: {
    marginTop: spacing.m,
    alignSelf: "flex-end",
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
  },
  modalCloseText: {
    color: colors.white,
    fontWeight: "700",
  },

  // Bottom dock (Book removed)
  bottomDock: {
    position: "absolute",
    left: spacing.l,
    right: spacing.l,
    bottom: spacing.l,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.m,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  dockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.m,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  dockBtnActive: {
    backgroundColor: colors.cardBlue,
  },
  dockIcon: {
    fontSize: 16,
    color: colors.textMuted,
  },
  dockIconActive: {
    color: colors.primary,
    fontWeight: "700",
  },
  dockLabel: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "600",
  },
});