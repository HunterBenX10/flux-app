import { betterAuth, type BetterAuthOptions } from "better-auth";
import { pool } from "./db";

const env = process.env;

/** Sign-in buttons appear only for the services that have keys. */
export const providers = (["github", "google"] as const).filter((p) =>
  p === "github" ? env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET : env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
);

// Password accounts exist only under `npm run dev`, for testing without GitHub or Google.
export const devPasswords = env.NODE_ENV === "development";

// Production uses its public address; each preview uses its branch's address.
const host = env.VERCEL_ENV === "production" ? env.VERCEL_PROJECT_PRODUCTION_URL : (env.VERCEL_BRANCH_URL ?? env.VERCEL_URL);
const baseURL = env.BETTER_AUTH_URL ?? (host ? `https://${host}` : "http://localhost:3000");

export const authOptions = {
  appName: "Flux",
  baseURL,
  database: pool ?? undefined,
  socialProviders: {
    ...(providers.includes("github") && {
      github: { clientId: env.GITHUB_CLIENT_ID!, clientSecret: env.GITHUB_CLIENT_SECRET! },
    }),
    ...(providers.includes("google") && {
      google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" as const },
    }),
  },
  emailAndPassword: { enabled: devPasswords },
  account: { encryptOAuthTokens: true },
  user: { deleteUser: { enabled: true } },
} satisfies BetterAuthOptions;

/** Null until both a database and a secret are configured. */
export const auth = pool && env.BETTER_AUTH_SECRET ? betterAuth(authOptions) : null;

export const canSignIn = !!auth && (providers.length > 0 || devPasswords);
