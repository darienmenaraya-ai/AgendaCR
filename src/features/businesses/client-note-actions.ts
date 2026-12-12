"use server";
import { logServerError } from "@/lib/safe-error-log";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { updateBusinessClientNoteSchema } from "@/features/businesses/client-note-schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { readFormData } from "@/lib/untrusted-input";

export type BusinessClientNoteActionState = {
  error: string | null;
  success: string | null;
};

export async function updateBusinessClientNoteAction(
  _previousState: BusinessClientNoteActionState,
  formData: FormData,
): Promise<BusinessClientNoteActionState> {
  const parsed = updateBusinessClientNoteSchema.safeParse(
    readFormData(formData),
  );
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa la nota ingresada.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Inicia sesión para administrar esta nota.",
        success: null,
      };
    }

    const limit = await checkRateLimit({
      scope: "business-client-note",
      identifier: session.user.id,
      maximum: 60,
      windowSeconds: 60 * 60,
    });
    if (!limit.allowed) {
      return {
        error:
          "Hiciste muchos cambios. Espera un momento e inténtalo de nuevo.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { appointments, businesses, businessClientNotes, staff } =
      await import("@/db/schema");
    const { and, eq, or } = await import("drizzle-orm");
    const [membership] = await db
      .select({ id: businesses.id })
      .from(businesses)
      .leftJoin(
        staff,
        and(
          eq(staff.businessId, businesses.id),
          eq(staff.userId, session.user.id),
          eq(staff.active, true),
        ),
      )
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          or(
            eq(businesses.ownerId, session.user.id),
            eq(staff.userId, session.user.id),
          ),
        ),
      )
      .limit(1);

    if (!membership) {
      return {
        error: "No tienes permiso para ver notas de este negocio.",
        success: null,
      };
    }

    const [clientAppointment] = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.businessId, membership.id),
          eq(appointments.clientId, parsed.data.clientId),
        ),
      )
      .limit(1);
    if (!clientAppointment) {
      return {
        error: "Este cliente no tiene citas con tu negocio.",
        success: null,
      };
    }

    if (parsed.data.note === null) {
      await db
        .delete(businessClientNotes)
        .where(
          and(
            eq(businessClientNotes.businessId, membership.id),
            eq(businessClientNotes.clientId, parsed.data.clientId),
          ),
        );
      revalidatePath("/inicio");
      return { error: null, success: "Nota eliminada." };
    }

    await db
      .insert(businessClientNotes)
      .values({
        businessId: membership.id,
        clientId: parsed.data.clientId,
        note: parsed.data.note,
        updatedBy: session.user.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [businessClientNotes.businessId, businessClientNotes.clientId],
        set: {
          note: parsed.data.note,
          updatedBy: session.user.id,
          updatedAt: new Date(),
        },
      });

    revalidatePath("/inicio");
    return { error: null, success: "Nota privada guardada." };
  } catch (error) {
    logServerError("No se pudo actualizar la nota privada.", error);
    return {
      error: "No pudimos guardar la nota. Inténtalo de nuevo.",
      success: null,
    };
  }
}
