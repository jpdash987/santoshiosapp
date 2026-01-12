export const colors = {
  primary: "#1F67B3",
  primaryDark: "#0D5CA8",
  card: "#F3F6FA",
  cardBlue: "#DCEAF9",
  chip: "#E8F2FF",
  text: "#1B1B1B",
  textMuted: "#6B7280",
  border: "#E5E7EB",
  white: "#FFFFFF",
  black: "#000000",
  green: "#23A26D",
  lightBlue: "#EAF4FF",

  muted: "#6B7280",
  success: "#23A26D",
  warning: "#F59E0B",
  background: "#FFFFFF",
} as const;

export const spacing = {
  xs: 6, s: 10, m: 14, l: 18, xl: 22
} as const;

export const radius = {
  sm: 8, md: 14, lg: 20, xl: 28, pill: 999,  l: 20,
} as const;

// Note the `as const` on fontWeight values to preserve literal types
export const typography = {
  h1: { fontSize: 28, fontWeight: "700" as const, letterSpacing: 0.3 },
  h2: { fontSize: 20, fontWeight: "700" as const },
  h3: { fontSize: 16, fontWeight: "700" as const },
  body: { fontSize: 14, fontWeight: "500" as const },
  small: { fontSize: 12, fontWeight: "500" as const }
} as const;


