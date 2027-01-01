import type { NextRequest } from "next/server";

/**
 * Build an absolute URL that preserves the client's original host and the
 * forwarded protocol (when behind a TLS-terminating proxy). Using the request
 * Host header keeps redirects and host-only session cookies on the same origin
 * the browser actually used, instead of Next.js's default `localhost`.
 */
export function absoluteUrl(req: NextRequest, path: string): URL {
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  const host = req.headers.get("host") ?? req.nextUrl.host;
  return new URL(path, `${proto}://${host}`);
}

/** Whether the request is HTTPS directly or via a TLS-terminating proxy. */
export function isHttps(req: NextRequest): boolean {
  return (
    (req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "")) === "https"
  );
}
