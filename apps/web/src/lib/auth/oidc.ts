import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

/** Minimal OpenID Connect client (Authorization Code flow + PKCE) for Keycloak. */

export interface OidcMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint?: string;
  jwks_uri: string;
}

export interface OidcTokens {
  access_token: string;
  id_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
}

export interface OidcClaims {
  sub: string;
  email: string;
  name: string;
  givenName?: string;
  familyName?: string;
  roles: string[];
}

export async function discoverOidc(issuer: string): Promise<OidcMetadata> {
  const url = `${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`OIDC discovery failed (${res.status})`);
  }
  return (await res.json()) as OidcMetadata;
}

export function randomPkceVerifier(): string {
  return randomBytes(32).toString("base64url");
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function randomState(): string {
  return randomBytes(16).toString("base64url");
}

export function buildAuthorizationUrl(
  metadata: OidcMetadata,
  params: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    state: string;
    scope?: string;
  },
): string {
  const url = new URL(metadata.authorization_endpoint);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", params.scope ?? "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export async function exchangeCode(
  metadata: OidcMetadata,
  params: {
    clientId: string;
    clientSecret?: string;
    redirectUri: string;
    code: string;
    codeVerifier: string;
  },
): Promise<OidcTokens> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri,
    client_id: params.clientId,
    code_verifier: params.codeVerifier,
  });
  if (params.clientSecret) {
    body.set("client_secret", params.clientSecret);
  }

  const res = await fetch(metadata.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Token exchange failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (await res.json()) as OidcTokens;
}

export async function verifyIdToken(
  metadata: OidcMetadata,
  idToken: string,
  clientId: string,
): Promise<OidcClaims> {
  const jwks = createRemoteJWKSet(new URL(metadata.jwks_uri));
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: metadata.issuer,
    audience: clientId,
  });
  return mapClaims(payload, clientId);
}

export function mapClaims(payload: JWTPayload, clientId: string): OidcClaims {
  const realmRoles = (payload.realm_access as { roles?: string[] } | undefined)?.roles ?? [];
  const clientRoles =
    (payload.resource_access as Record<string, { roles?: string[] }> | undefined)?.[clientId]?.roles ?? [];
  return {
    sub: String(payload.sub ?? ""),
    email: String(payload.email ?? ""),
    name: String(payload.name ?? payload.preferred_username ?? payload.email ?? ""),
    givenName: payload.given_name ? String(payload.given_name) : undefined,
    familyName: payload.family_name ? String(payload.family_name) : undefined,
    roles: [...new Set([...realmRoles, ...clientRoles])],
  };
}

export function buildLogoutUrl(metadata: OidcMetadata, postLogoutRedirectUri: string): string {
  if (!metadata.end_session_endpoint) return postLogoutRedirectUri;
  const url = new URL(metadata.end_session_endpoint);
  url.searchParams.set("post_logout_redirect_uri", postLogoutRedirectUri);
  url.searchParams.set("client_id", "debenox-web");
  return url.toString();
}
