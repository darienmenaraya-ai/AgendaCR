import "server-only";

import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { haveIBeenPwned } from "better-auth/plugins";

import { db } from "@/db";
import { account, rateLimit, session, user, verification } from "@/db/schema";
import { sendEmailVerificationNotification } from "@/lib/email";
import { enforceSessionRevocationOnPasswordChange } from "@/lib/auth-security";
import { signUpPasswordSchema } from "@/lib/auth-validation";
import { getAppBaseUrl, getTrustedAppOrigins } from "@/lib/app-url";
import {
  checkRateLimit,
  createAuthRateLimitError,
  consumeAuthRateLimit,
  getAuthAccountRateLimit,
} from "@/lib/rate-limit";

const secret = process.env.BETTER_AUTH_SECRET;
const baseURL = getAppBaseUrl();
const emailVerificationEnabled = Boolean(
  process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL,
);

if (!secret || secret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET debe tener al menos 32 caracteres.");
}

export const auth = betterAuth({
  appName: "AgendaCR",
  baseURL,
  trustedOrigins: getTrustedAppOrigins(),
  secret,
  plugins: [
    haveIBeenPwned({
      enabled: process.env.NODE_ENV === "production",
      customPasswordCompromisedMessage:
        "Esta contraseña aparece en filtraciones conocidas. Elige otra contraseña larga y única.",
    }),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  hooks: {
    before: createAuthMiddleware(async (context) => {
      const accountLimit = getAuthAccountRateLimit(context.path, context.body);

      if (accountLimit) {
        const result = await checkRateLimit({
          scope: accountLimit.scope,
          identifier: accountLimit.email,
          maximum: accountLimit.maximum,
          windowSeconds: accountLimit.windowSeconds,
        });
        if (!result.allowed) {
          throw createAuthRateLimitError(result.retryAfterSeconds);
        }
      }

      if (context.path === "/sign-up/email") {
        const password = signUpPasswordSchema.safeParse(context.body.password);
        if (!password.success) {
          throw new APIError("BAD_REQUEST", {
            message:
              password.error.issues[0]?.message ??
              "La contraseña no cumple los requisitos de seguridad.",
          });
        }
      }

      if (context.path !== "/change-password") return;

      return {
        context: {
          body: enforceSessionRevocationOnPasswordChange(context.body),
        },
      };
    }),
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification, rateLimit },
  }),
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 120,
    customStorage: { consume: consumeAuthRateLimit },
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3_600, max: 5 },
    },
  },
  emailVerification: emailVerificationEnabled
    ? {
        sendOnSignUp: true,
        sendOnSignIn: true,
        autoSignInAfterVerification: true,
        expiresIn: 60 * 60,
        sendVerificationEmail: async ({ user, url }) => {
          await sendEmailVerificationNotification({
            to: user.email,
            userName: user.name,
            verificationUrl: url,
          });
        },
      }
    : undefined,
  advanced: {
    database: {
      generateId: "uuid",
    },
    ipAddress: {
      // Vercel overwrites this system header with the actual client IP.
      ipAddressHeaders: process.env.VERCEL
        ? ["x-vercel-forwarded-for"]
        : ["x-forwarded-for"],
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: emailVerificationEnabled,
    autoSignIn: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
});
