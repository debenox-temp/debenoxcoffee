/** Centralised, server-safe access to environment configuration. */

export const env = {
  /** ERPNext / Frappe base URL, e.g. https://erp.example.com */
  erpnextUrl: process.env.ERPNEXT_URL ?? "",
  erpnextApiKey: process.env.ERPNEXT_API_KEY ?? "",
  erpnextApiSecret: process.env.ERPNEXT_API_SECRET ?? "",

  /** Public origin of this app. */
  appUrl: process.env.APP_URL ?? "http://localhost:3000",

  /** Session signing secret (jose HS256). */
  sessionSecret: process.env.SESSION_SECRET ?? "insecure-dev-secret-change-me",

  /** Demo mode: serve seeded Debenox Coffee data without a live ERPNext. */
  demoMode:
    process.env.DEMO_MODE === "true" ||
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    false,
};

export function isDemoMode(): boolean {
  return env.demoMode || !env.erpnextUrl;
}

export function hasErpnextConfig(): boolean {
  return Boolean(env.erpnextUrl && env.erpnextApiKey && env.erpnextApiSecret);
}
