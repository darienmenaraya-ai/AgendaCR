"use server";
import { logServerError } from "@/lib/safe-error-log";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { findAvailableSlotsForService } from "@/features/availability/queries";
import { getLocalDateForInstant } from "@/features/availability/availability";
import {
  cancelWaitlistEntrySchema,
  joinWaitlistSchema,
} from "@/features/waitlist/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { readFormData } from "@/lib/untrusted-input";

export type WaitlistActionState = {
  error: string | null;
  success: string | null;
};

export async function joinWaitlistAction(
  _previousState: WaitlistActionState,
  formData: FormData,
): Promise<WaitlistActionState> {
  const parsed = joinWaitlistSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa la fecha seleccionada.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Inicia sesión para unirte a la lista de espera.",
        success: null,
      };
    }

    const limit = await checkRateLimit({
      scope: "waitlist-join",
      identifier: session.user.id,
      maximum: 10,
      windowSeconds: 60 * 60 * 24,
    });
    if (!limit.allowed) {
      return {
        error: "Alcanzaste el límite diario de solicitudes.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { businesses, services, waitlistEntries } =
      await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const [business] = await db
      .select({
        id: businesses.id,
        slug: businesses.slug,
        timeZone: businesses.timezone,
      })
      .from(businesses)
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          isNull(businesses.archivedAt),
        ),
      )
      .limit(1);
    if (!business)
      return { error: "No encontramos ese negocio.", success: null };

    const [service] = await db
      .select({ id: services.id })
      .from(services)
      .where(
        and(
          eq(services.id, parsed.data.serviceId),
          eq(services.businessId, business.id),
          eq(services.active, true),
        ),
      )
      .limit(1);
    if (!service) {
      return { error: "Ese servicio ya no está disponible.", success: null };
    }

    const today = getLocalDateForInstant(new Date(), business.timeZone);
    if (!today || parsed.data.preferredDate < today) {
      return { error: "Elige hoy o una fecha futura.", success: null };
    }

    const availability = await findAvailableSlotsForService({
      businessId: business.id,
      serviceId: service.id,
      date: parsed.data.preferredDate,
    });
    if (availability.status !== "ok") {
      if (availability.status === "booking-window-exceeded") {
        return {
          error: `Este negocio permite solicitar lista de espera hasta ${availability.maximumBookingAdvanceDays} días de anticipación.`,
          success: null,
        };
      }
      return {
        error: "No pudimos consultar ese día. Inténtalo de nuevo.",
        success: null,
      };
    }
    if (availability.slots.length > 0) {
      return {
        error: "Ya hay horarios disponibles. Elige uno para reservar.",
        success: null,
      };
    }

    const [existing] = await db
      .select({ id: waitlistEntries.id, status: waitlistEntries.status })
      .from(waitlistEntries)
      .where(
        and(
          eq(waitlistEntries.clientId, session.user.id),
          eq(waitlistEntries.businessId, business.id),
          eq(waitlistEntries.serviceId, service.id),
          eq(waitlistEntries.preferredDate, parsed.data.preferredDate),
        ),
      )
      .limit(1);

    if (existing?.status === "waiting") {
      return {
        error: null,
        success: "Ya estás en la lista para ese día y servicio.",
      };
    }

    if (existing) {
      await db
        .update(waitlistEntries)
        .set({ status: "waiting", lastNotifiedAt: null, createdAt: new Date() })
        .where(eq(waitlistEntries.id, existing.id));
    } else {
      await db
        .insert(waitlistEntries)
        .values({
          clientId: session.user.id,
          businessId: business.id,
          serviceId: service.id,
          preferredDate: parsed.data.preferredDate,
        })
        .onConflictDoNothing();
    }

    revalidatePath("/inicio");
    revalidatePath(`/${business.slug}`);
    return {
      error: null,
      success:
        process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL
          ? "Listo. Te avisaremos si se libera un horario para esa fecha."
          : "Listo. El negocio verá tu solicitud; los avisos automáticos estarán disponibles al configurar el correo.",
    };
  } catch (error) {
    logServerError("No se pudo agregar a la lista de espera.", error);
    return {
      error: "No pudimos guardar tu solicitud. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export async function cancelWaitlistEntryAction(
  _previousState: WaitlistActionState,
  formData: FormData,
): Promise<WaitlistActionState> {
  const parsed = cancelWaitlistEntrySchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return { error: "No pudimos quitar esta solicitud.", success: null };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session)
      return { error: "Inicia sesión para continuar.", success: null };

    const { db } = await import("@/db");
    const { waitlistEntries } = await import("@/db/schema");
    const { and, eq } = await import("drizzle-orm");
    const removed = await db
      .update(waitlistEntries)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(waitlistEntries.id, parsed.data.entryId),
          eq(waitlistEntries.clientId, session.user.id),
          eq(waitlistEntries.status, "waiting"),
        ),
      )
      .returning({ id: waitlistEntries.id });
    if (!removed.length) {
      return {
        error: "La solicitud ya fue quitada o no te pertenece.",
        success: null,
      };
    }

    revalidatePath("/inicio");
    return { error: null, success: "Te quitamos de la lista de espera." };
  } catch (error) {
    logServerError("No se pudo cancelar la solicitud de espera.", error);
    return {
      error: "No pudimos quitar la solicitud. Inténtalo de nuevo.",
      success: null,
    };
  }
}
