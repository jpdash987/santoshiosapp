import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loginWithMobile } from "../api/auth";
import {
  getBaseUrl,
  http,
  setBaseUrl,
  setTenant,
} from "../api/http";
import { resolveTenantByMobile } from "../api/resolver";
import { colors, radius, spacing, typography } from "../theme/tokens";

export default function LoginScreen() {
  const nav = useNavigation<any>();

  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const isMobileValid = /^\d{10}$/.test(mobile);
  const isPwValid = password.length >= 6;
  const canSubmit = isMobileValid && isPwValid && !loading;

  async function onLogin() {
    if (!canSubmit) return;
    setLoading(true);

    try {
      /* --------------------------------------------------
         1️⃣ FORCE BASE URL FIRST (CRITICAL FIX)
      -------------------------------------------------- */
      const DEV_BASE = "http://192.168.29.135:8080";
      const effectiveBaseUrl = __DEV__ ? DEV_BASE : await getBaseUrl();
      await setBaseUrl(effectiveBaseUrl);

      if (__DEV__) {
        console.log("Base URL set to:", effectiveBaseUrl);
      }

      /* --------------------------------------------------
         2️⃣ RESOLVE TENANT (NOW SAFE)
      -------------------------------------------------- */
      const { tenantId } = await resolveTenantByMobile(mobile);
      await setTenant(tenantId);

      if (__DEV__) {
        console.log("Tenant resolved:", tenantId);
      }

      /* --------------------------------------------------
         3️⃣ LOGIN
      -------------------------------------------------- */
      await loginWithMobile(mobile, password);

      /* --------------------------------------------------
         4️⃣ VERIFY ROLE
      -------------------------------------------------- */
      const meResp = await http("/doctor/me", { method: "GET" });
      const me = meResp?.data;

      if (!me) {
        throw new Error("Doctor profile not found.");
      }

      const role = String(me.role || "").toUpperCase();
      if (role !== "DOCTOR") {
        throw new Error("Current user is not a doctor.");
      }

      nav.replace("Dashboard");
    } catch (e: any) {
      console.error("LOGIN ERROR:", e);

      const msg =
        e?.name === "AbortError"
          ? "Login timed out. Ensure phone and server are on the same Wi-Fi."
          : e?.status === 401 || e?.status === 403
          ? "Invalid mobile number or password."
          : e?.message || "Sign-in failed.";

      Alert.alert("Login", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.container}>
          <Image
            source={{ uri: "https://i.ibb.co/YBYzWyV/neuron-logo.png" }}
            style={styles.avatar}
          />
          <Text style={styles.title}>Doctor’s Portal</Text>

          <View style={styles.card}>
            <View style={styles.inputWrap}>
              <Text style={styles.inputIcon}>👤</Text>
              <TextInput
                style={styles.input}
                placeholder="Mobile No"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={mobile}
                onChangeText={(t) => setMobile(t.replace(/\D/g, ""))}
                maxLength={10}
              />
            </View>

            <View style={styles.inputWrap}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPw}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPw((s) => !s)}
                style={styles.eyeBtn}
              >
                <Text style={{ fontSize: 16 }}>
                  {showPw ? "🙈" : "👁️"}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.row}>
              <TouchableOpacity
                onPress={() => setRemember((r) => !r)}
                style={styles.remember}
              >
                <View
                  style={[
                    styles.checkbox,
                    remember && styles.checkboxChecked,
                  ]}
                >
                  {remember && (
                    <Text style={{ color: colors.white, fontSize: 12 }}>
                      ✓
                    </Text>
                  )}
                </View>
                <Text style={styles.rememberLabel}>Remember me</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    "Forgot Password",
                    "Reset workflow not implemented yet."
                  )
                }
              >
                <Text style={styles.forgot}>Forgot Password ?</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              disabled={!canSubmit}
              onPress={onLogin}
              style={[
                styles.btn,
                !canSubmit && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.btnLabel}>
                {loading ? "Logging…" : "Login"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ----------------------- STYLES ----------------------- */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    marginBottom: spacing.m,
    backgroundColor: colors.primary,
  },
  title: {
    ...typography.h1,
    color: colors.primary,
    marginBottom: spacing.l,
  },
  card: {
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.l,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    height: 48,
    paddingHorizontal: spacing.m,
    marginBottom: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputIcon: { fontSize: 18, marginRight: spacing.s },
  input: { flex: 1, fontSize: 15, color: colors.text },
  eyeBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: spacing.m,
  },
  remember: { flexDirection: "row", alignItems: "center" },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: "#333",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
    backgroundColor: colors.white,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  rememberLabel: { fontSize: 12, color: colors.text },
  forgot: { fontSize: 12, color: colors.text },
  btn: {
    backgroundColor: colors.primary,
    height: 46,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  btnLabel: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
});
