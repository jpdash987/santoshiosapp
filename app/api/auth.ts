import { http, setAuthToken, setTenant } from "./http";

export type LoginResponse = {
  accessToken?: string;
  user?: { id: string; name: string; role: string; avatarUrl?: string; tenantId?: string };
  userId?: string;
  name?: string;
  fullName?: string;
  role?: string;
  avatarUrl?: string;
  tenantId?: string;
  token?: string;
  doctorId?: string;
  username?: string;
  mobile?: string;
};

export async function loginWithMobile(mobile: string, password: string): Promise<LoginResponse> {
  const { data } = await http("/auth/login", {
    method: "POST",
    body: { mobile, password }
  });

  const token: string | undefined = data?.token || data?.accessToken;
  if (!token) throw new Error("Missing token");
  await setAuthToken(token);

  // Try tenant from login
  let tenantId: string | undefined = data?.user?.tenantId || data?.tenantId;
  if (tenantId) {
    await setTenant(tenantId);
  } else {
    // Fallback: fetch /me to infer tenant and ensure doctor role
    try {
      const meResp = await http("/doctor/me", { method: "GET" });
      const me = meResp?.data || {};
      if (me?.tenantId) {
        tenantId = me.tenantId;
        await setTenant(tenantId);
      }
    } catch {
      // ignore here; LoginScreen will verify /me again and show an error if needed
    }
  }

  return data as LoginResponse;
}
export async function logoutApi(): Promise<void> {
  try {
    await http("/auth/logout", { method: "POST" });
  } catch {
    // ignore network errors during logout
  }
  await setAuthToken(null);
  await setTenant(undefined);
}