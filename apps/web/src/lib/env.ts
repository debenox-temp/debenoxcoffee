/** Centralised, server-safe access to environment configuration. */

export const env = {
  /** PostgreSQL connection string, e.g. postgres://user:pass@localhost:5432/debenox */
  databaseUrl: process.env.DATABASE_URL ?? "postgres://debenox:debenox@localhost:5432/debenox",

  /** Public origin of this app. */
  appUrl: process.env.APP_URL ?? "http://localhost:3000",

  /** Session signing secret (jose HS256). */
  sessionSecret: process.env.SESSION_SECRET ?? "insecure-dev-secret-change-me",
};
