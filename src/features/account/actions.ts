"use server";

import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { checkRateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/safe-error-log";
import { readFormData } from "@/lib/untrusted-input";

const deleteAccountSchema = z.strictObject({
  password: z.string().min(1).max(128),
  confirmation: z.literal("ELIMINAR MI CUENTA", {
    error: "Escribe ELIMINAR MI CUENTA para confirmar.",
  }),
});

export type DeleteAccountState = {
  error: string | null;
  success: boolean;
};

export async function deleteAccountAction(
  _previousState: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const parsed = deleteAccountSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa la confirmación.",
      success: false,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const requestHeaders = await headers();
    const currentSession = await auth.api.getSession({
      headers: requestHeaders,
    });
    if (!currentSession) {
      return {
        error: "Tu sesión terminó. Inicia sesión de nuevo.",
        success: false,
      };
    }

    const limit = await checkRateLimit({
      scope: "delete-account",
      identifier: currentSession.user.id,
      maximum: 3,
      windowSeconds: 60 * 60,
    });
    if (!limit.allowed) {
      return {
        error:
          "Hiciste varios intentos. Espera una hora y vuelve a intentarlo.",
        success: false,
      };
    }

    try {
      await auth.api.verifyPassword({
        body: { password: parsed.data.password },
        headers: requestHeaders,
      });
    } catch {
      return {
        error:
          "No pudimos confirmar tu contraseña. Inicia sesión de nuevo y vuelve a intentarlo.",
        success: false,
      };
    }

    const { db } = await import("@/db");
    const {
      account,
      appointments,
      businesses,
      businessClientNotes,
      businessFavorites,
      businessReviews,
      payments,
      promotions,
      services,
      session,
      staff,
      staffInvitations,
      user,
      verification,
      waitlistEntries,
    } = await import("@/db/schema");
    const userId = currentSession.user.id;
    const email = currentSession.user.email;
    const now = new Date();
    const ownedBusinessIds = db
      .select({ id: businesses.id })
      .from(businesses)
      .where(
        and(eq(businesses.ownerId, userId), isNull(businesses.archivedAt)),
      );
    const userStaffIds = db
      .select({ id: staff.id })
      .from(staff)
      .where(eq(staff.userId, userId));
    const clientAppointmentIds = db
      .select({ id: appointments.id })
      .from(appointments)
      .where(eq(appointments.clientId, userId));

    await db.batch([
      db
        .update(user)
        .set({
          name: "Cuenta eliminada",
          email: `deleted+${userId}@deleted.invalid`,
          emailVerified: false,
          image: null,
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(user.id, userId)),
      db.delete(session).where(eq(session.userId, userId)),
      db.delete(account).where(eq(account.userId, userId)),
      db.delete(verification).where(eq(verification.identifier, email)),
      db.delete(businessFavorites).where(eq(businessFavorites.userId, userId)),
      db
        .delete(waitlistEntries)
        .where(
          or(
            eq(waitlistEntries.clientId, userId),
            inArray(waitlistEntries.businessId, ownedBusinessIds),
          ),
        ),
      db
        .delete(businessClientNotes)
        .where(
          or(
            eq(businessClientNotes.clientId, userId),
            eq(businessClientNotes.updatedBy, userId),
            inArray(businessClientNotes.businessId, ownedBusinessIds),
          ),
        ),
      db
        .delete(businessReviews)
        .where(inArray(businessReviews.appointmentId, clientAppointmentIds)),
      db
        .update(payments)
        .set({
          reference: "ELIMINADO",
          reviewNote: sql`case when ${payments.status} = 'rejected' then 'Cuenta eliminada' else null end`,
        })
        .where(
          or(
            eq(payments.reportedBy, userId),
            eq(payments.reviewedBy, userId),
            inArray(payments.appointmentId, clientAppointmentIds),
          ),
        ),
      db
        .update(appointments)
        .set({
          status: sql`case
            when ${appointments.status} in ('pending', 'confirmed')
              and ${appointments.startsAt} > ${now}
            then 'cancelled'::appointment_status
            else ${appointments.status}
          end`,
          notes: sql`case when ${appointments.clientId} = ${userId} then null else ${appointments.notes} end`,
        })
        .where(
          or(
            eq(appointments.clientId, userId),
            inArray(appointments.businessId, ownedBusinessIds),
            inArray(appointments.staffId, userStaffIds),
          ),
        ),
      db
        .update(staff)
        .set({ active: false, displayName: "Profesional eliminado" })
        .where(eq(staff.userId, userId)),
      db
        .delete(staffInvitations)
        .where(
          or(
            eq(staffInvitations.invitedBy, userId),
            eq(staffInvitations.email, email),
            inArray(staffInvitations.businessId, ownedBusinessIds),
          ),
        ),
      db
        .update(businesses)
        .set({
          name: "Negocio cerrado",
          slug: sql`'negocio-cerrado-' || left(${businesses.id}::text, 8)`,
          phone: null,
          whatsapp: null,
          archivedAt: now,
        })
        .where(
          and(eq(businesses.ownerId, userId), isNull(businesses.archivedAt)),
        ),
      db
        .update(services)
        .set({ active: false })
        .where(inArray(services.businessId, ownedBusinessIds)),
      db
        .update(promotions)
        .set({ active: false })
        .where(inArray(promotions.businessId, ownedBusinessIds)),
      db
        .update(staff)
        .set({ active: false })
        .where(inArray(staff.businessId, ownedBusinessIds)),
    ] as const);

    revalidatePath("/");
    revalidatePath("/negocios");
    revalidatePath("/inicio");
    revalidatePath("/favoritos");
    return { error: null, success: true };
  } catch (error) {
    logServerError("No se pudo completar la eliminación de la cuenta.", error);
    return {
      error: "No pudimos eliminar tu cuenta. Inténtalo de nuevo más tarde.",
      success: false,
    };
  }
}
