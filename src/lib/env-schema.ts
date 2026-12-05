import { z } from "zod";

const optionalTrimmedString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().min(1).optional(),
);

const postgresUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z
    .url()
    .refine((value) =>
      ["postgres:", "postgresql:"].includes(new URL(value).protocol),
    )
    .optional(),
);

const serverEnvironmentSchema = z
  .object({
    DATABASE_URL: z
      .url()
      .refine((value) =>
        ["postgres:", "postgresql:"].includes(new URL(value).protocol),
      ),
    DATABASE_URL_UNPOOLED: postgresUrl,
    DATABASE_TEST_URL: postgresUrl,
    DATABASE_DEMO_URL: postgresUrl,
    BETTER_AUTH_SECRET: z.string().trim().min(32),
    BETTER_AUTH_URL: z.url().refine((value) => {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password
      );
    }),
    RESEND_API_KEY: optionalTrimmedString,
    RESEND_FROM_EMAIL: optionalTrimmedString,
    CRON_SECRET: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? undefined : value,
      z.string().trim().min(32).optional(),
    ),
    APP_TIMEZONE: z
      .string()
      .trim()
      .min(1)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    AI_API_KEY: optionalTrimmedString,
    AI_MODEL: optionalTrimmedString,
    NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  })
  .superRefine((environment, context) => {
    const databaseUrls = [
      ["DATABASE_URL", environment.DATABASE_URL],
      ["DATABASE_URL_UNPOOLED", environment.DATABASE_URL_UNPOOLED],
      ["DATABASE_TEST_URL", environment.DATABASE_TEST_URL],
      ["DATABASE_DEMO_URL", environment.DATABASE_DEMO_URL],
    ] as const;

    for (const [key, value] of databaseUrls) {
      if (!value) continue;

      const url = new URL(value);
      if (
        url.hostname.endsWith(".neon.tech") &&
        !["require", "verify-full"].includes(
          url.searchParams.get("sslmode") ?? "",
        )
      ) {
        context.addIssue({
          code: "custom",
          path: [key],
          message: "debe exigir TLS con sslmode=require o sslmode=verify-full",
        });
      }
    }

    const applicationDatabaseUrl = new URL(environment.DATABASE_URL);
    const migrationDatabaseUrl = environment.DATABASE_URL_UNPOOLED
      ? new URL(environment.DATABASE_URL_UNPOOLED)
      : undefined;

    if (
      applicationDatabaseUrl.hostname.endsWith(".neon.tech") &&
      applicationDatabaseUrl.username === "neondb_owner"
    ) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "debe usar el rol limitado de la aplicación, no neondb_owner",
      });
    }

    if (
      migrationDatabaseUrl &&
      applicationDatabaseUrl.username === migrationDatabaseUrl.username
    ) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL_UNPOOLED"],
        message: "debe usar un rol distinto al de la conexión de la aplicación",
      });
    }

    const authUrl = new URL(environment.BETTER_AUTH_URL);
    const isLocalHttp =
      authUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(authUrl.hostname);

    if (
      environment.NODE_ENV === "production" &&
      authUrl.protocol !== "https:" &&
      !isLocalHttp
    ) {
      context.addIssue({
        code: "custom",
        path: ["BETTER_AUTH_URL"],
        message: "debe usar HTTPS en producción",
      });
    }
  });

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

/** Parse un conjunto explícito de variables sin revelar sus valores en errores. */
export function parseServerEnvironment(input: NodeJS.ProcessEnv) {
  const result = serverEnvironmentSchema.safeParse(input);

  if (!result.success) {
    const names = [
      ...new Set(result.error.issues.map((issue) => issue.path[0])),
    ]
      .filter((name): name is string => typeof name === "string")
      .sort();
    throw new Error(
      `Configuración del servidor inválida. Revisa estas variables: ${names.join(", ")}.`,
    );
  }

  return result.data;
}
