"use server";
import { logServerError } from "@/lib/safe-error-log";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { checkRateLimit } from "@/lib/rate-limit";
import { hasPostgresCode } from "@/lib/postgres-errors";
import { createBusinessReviewSchema } from "@/features/businesses/review-schemas";
import { readFormData } from "@/lib/untrusted-input";

export type BusinessReviewActionState = {
  error: string | null;
  success: string | null;
};

export async function createBusinessReviewAction(
  _previousState: BusinessReviewActionState,
  formData: FormData,
): Promise<BusinessReviewActionState> {
  const parsed = createBusinessReviewSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa tu reseña.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return { error: "Inicia sesión para dejar una reseña.", success: null };
    }

    const limit = await checkRateLimit({
      scope: "business-review",
      identifier: session.user.id,
      maximum: 5,
      windowSeconds: 60 * 60 * 24,
    });
    if (!limit.allowed) {
      return {
        error: "Alcanzaste el límite diario de reseñas. Inténtalo mañana.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { appointments, businesses, businessReviews } =
      await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const [appointment] = await db
      .select({ id: appointments.id, slug: businesses.slug })
      .from(appointments)
      .innerJoin(businesses, eq(appointments.businessId, businesses.id))
      .where(
        and(
          eq(appointments.id, parsed.data.appointmentId),
          eq(appointments.clientId, session.user.id),
          eq(appointments.status, "completed"),
          isNull(businesses.archivedAt),
        ),
      )
      .limit(1);

    if (!appointment) {
      return {
        error: "Solo puedes reseñar una cita completada de tu cuenta.",
        success: null,
      };
    }

    await db.insert(businessReviews).values({
      appointmentId: appointment.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    revalidatePath("/inicio");
    revalidatePath("/negocios");
    revalidatePath(`/${appointment.slug}`);
    return { error: null, success: "Gracias. Tu reseña ya está publicada." };
  } catch (error) {
    if (hasPostgresCode(error, "23505")) {
      return {
        error: "Ya enviaste una reseña para esta cita.",
        success: null,
      };
    }
    logServerError("No se pudo guardar la reseña.", error);
    return {
      error: "No pudimos guardar tu reseña. Inténtalo de nuevo.",
      success: null,
    };
  }
}
