import { logServerError } from "@/lib/safe-error-log";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { headers } from "next/headers";
import { connection } from "next/server";

import { findAvailableSlotsForService } from "@/features/availability/queries";
import {
  assistantRequestSchema,
  buildAssistantSystemPrompt,
} from "@/features/ai-assistant/schemas";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

export async function POST(request: Request) {
  await connection();

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json(
      { error: "Inicia sesión para usar el asistente." },
      { status: 401 },
    );
  }

  try {
    const limit = await checkRateLimit({
      scope: "booking-assistant",
      identifier: session.user.id,
      maximum: 8,
      windowSeconds: 10 * 60,
    });
    if (!limit.allowed) {
      return Response.json(
        {
          error:
            "Has usado varias consultas. Espera unos minutos para volver a intentarlo.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      );
    }
    const dailyLimit = await checkRateLimit({
      scope: "booking-assistant-daily",
      identifier: session.user.id,
      maximum: 20,
      windowSeconds: 24 * 60 * 60,
    });
    if (!dailyLimit.allowed) {
      return Response.json(
        {
          error:
            "Alcanzaste el límite diario del asistente. Puedes reservar usando el formulario normal.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(dailyLimit.retryAfterSeconds) },
        },
      );
    }
    const applicationLimit = await checkRateLimit({
      scope: "booking-assistant-global-daily",
      identifier: "all-users",
      maximum: 60,
      windowSeconds: 24 * 60 * 60,
    });
    if (!applicationLimit.allowed) {
      return Response.json(
        {
          error:
            "El asistente alcanzó el límite diario del proyecto. Puedes continuar con la reserva normal.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(applicationLimit.retryAfterSeconds),
          },
        },
      );
    }
  } catch (error) {
    logServerError("No se pudo comprobar el límite del asistente.", error);
    return Response.json(
      { error: "El asistente no está disponible en este momento." },
      { status: 503 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_000) {
    return Response.json(
      { error: "La conversación es demasiado larga." },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 16_000) {
      return Response.json(
        { error: "La conversación es demasiado larga." },
        { status: 413 },
      );
    }
    body = JSON.parse(rawBody);
  } catch {
    return Response.json(
      { error: "No pudimos leer la consulta." },
      { status: 400 },
    );
  }

  const parsed = assistantRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return Response.json(
      { error: "Envía una consulta válida para el asistente." },
      { status: 400 },
    );
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "El asistente aún no está conectado a un proveedor de IA." },
      { status: 503 },
    );
  }

  try {
    const { businessId, serviceId, date, messages } = parsed.data;
    const lookup = await findAvailableSlotsForService({
      businessId,
      serviceId,
      date,
    });
    if (lookup.status !== "ok") {
      if (lookup.status === "booking-window-exceeded") {
        return Response.json(
          {
            error: `Este negocio permite reservar hasta ${lookup.maximumBookingAdvanceDays} días de anticipación.`,
          },
          { status: 422 },
        );
      }
      return Response.json(
        { error: "No pudimos consultar este servicio y su disponibilidad." },
        { status: 404 },
      );
    }

    const { db } = await import("@/db");
    const { businesses, services } = await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const [business] = await db
      .select({ name: businesses.name })
      .from(businesses)
      .where(and(eq(businesses.id, businessId), isNull(businesses.archivedAt)))
      .limit(1);
    const [service] = await db
      .select({
        name: services.name,
        durationMinutes: services.durationMinutes,
        priceCrc: services.priceCrc,
      })
      .from(services)
      .where(
        and(
          eq(services.id, serviceId),
          eq(services.businessId, businessId),
          eq(services.active, true),
        ),
      )
      .limit(1);

    if (!business || !service) {
      return Response.json(
        { error: "No encontramos ese servicio para este negocio." },
        { status: 404 },
      );
    }

    const openai = createOpenAI({ apiKey });
    const result = await generateText({
      model: openai(process.env.AI_MODEL || "gpt-4.1-mini"),
      system: buildAssistantSystemPrompt({
        businessName: business.name,
        serviceName: service.name,
        durationMinutes: service.durationMinutes,
        priceCrc: service.priceCrc,
        date,
        timeZone: lookup.timeZone,
        availableSlots: lookup.slots,
      }),
      messages: messages.map(({ role, text }) => ({ role, content: text })),
      maxOutputTokens: 350,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(15_000),
      providerOptions: { openai: { store: false } },
    });

    return Response.json(
      { answer: result.text },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logServerError("Falló la respuesta del asistente de reservas.", error);
    return Response.json(
      {
        error: getAssistantErrorMessage(error),
      },
      { status: 502 },
    );
  }
}

function getAssistantErrorMessage(error: unknown): string {
  const statusCode = getErrorStatusCode(error);

  if (statusCode === 401) {
    return "La clave de OpenAI no es válida o venció. Revisa AI_API_KEY en .env.local.";
  }
  if (statusCode === 403) {
    return "OpenAI rechazó la clave por permisos insuficientes. Habilita Responses: Write y List models: Read en los permisos de la clave.";
  }
  if (statusCode === 429) {
    const errorCode = getApiErrorCode(error);
    if (errorCode === "credit_balance_exhausted") {
      return "El saldo de la API de OpenAI se agotó. Agrega crédito en Billing para usar el asistente; puedes continuar con la reserva normal.";
    }
    return "OpenAI alcanzó el límite de uso o no tiene crédito disponible. Revisa Usage y Billing en tu proyecto.";
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return "OpenAI tardó demasiado en responder. Inténtalo otra vez; también puedes continuar con la reserva normal.";
  }

  return "No pudimos conectar con OpenAI. Revisa los permisos de AI_API_KEY e inténtalo de nuevo.";
}

function getErrorStatusCode(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  ) {
    return error.statusCode;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "cause" in error &&
    error.cause !== error
  ) {
    return getErrorStatusCode(error.cause);
  }

  return undefined;
}

function getApiErrorCode(error: unknown): string | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("data" in error) ||
    typeof error.data !== "object" ||
    error.data === null ||
    !("error" in error.data) ||
    typeof error.data.error !== "object" ||
    error.data.error === null ||
    !("code" in error.data.error) ||
    typeof error.data.error.code !== "string"
  ) {
    return undefined;
  }

  return error.data.error.code;
}
