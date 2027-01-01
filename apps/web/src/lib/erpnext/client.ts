import { env } from "@/lib/env";

/**
 * Server-side only ERPNext REST client.
 *
 * Uses Frappe token auth (Authorization: token api_key:api_secret) for a
 * dedicated, least-privilege integration account. These credentials must never
 * be exposed to the browser — this module is imported exclusively from server
 * components and route handlers.
 */

export class ErpnextError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "ErpnextError";
    this.status = status;
  }
}

export interface ErpnextCallOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  params?: Record<string, string | number | undefined>;
  admin?: boolean;
}

function credentials(admin: boolean): { key: string; secret: string } {
  if (admin) {
    return { key: env.erpnextApiKey, secret: env.erpnextApiSecret };
  }
  return { key: env.erpnextApiKey, secret: env.erpnextApiSecret };
}

export async function erpnextCall<T = unknown>(
  method: string,
  options: ErpnextCallOptions = {},
): Promise<T> {
  if (!env.erpnextUrl) {
    throw new ErpnextError("ERPNext is not configured.", 503);
  }

  const { key, secret } = credentials(options.admin ?? false);
  const token = Buffer.from(`${key}:${secret}`).toString("base64");

  const url = new URL(`/api/method/${method}`, env.erpnextUrl);
  if (options.params) {
    for (const [k, v] of Object.entries(options.params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  let body: string | undefined;
  if (options.body !== undefined) {
    body = JSON.stringify(options.body);
  }

  const res = await fetch(url.toString(), {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers: {
      Authorization: `token ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ErpnextError(`ERPNext request failed (${res.status}): ${text.slice(0, 300)}`, res.status);
  }

  const json = (await res.json().catch(() => ({}))) as { message?: unknown };
  // Frappe wraps whitelisted method results under `.message`.
  return (json.message ?? json) as T;
}
