"use server";
import { logServerError } from "@/lib/safe-error-log";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import {
  calculatePromotionDiscount,
  isPromotionValidOnDate,
} from "@/features/promotions/discounts";
import {
  promotionFormSchema,
  updatePromotionStatusSchema,
  validatePromotionSchema,
  type PromotionQuote,
  type PromotionValidationState,
} from "@/features/promotions/schemas";
import { getLocalDateForInstant } from "@/features/availability/availability";
import { hasPostgresCode } from "@/lib/postgres-errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { readFormData } from "@/lib/untrusted-input";

export type PromotionActionState = {
  error: string | null;
  success: string | null;
};

export async function createPromotionAction(
  _previousState: PromotionActionState,
  formData: FormData,
): Promise<PromotionActionState> {
  const parsed = promotionFormSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos de la promoción.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return { error: "Inicia sesión para crear promociones.", success: null };
    }

    const limit = await checkRateLimit({
      scope: "create-promotion",
      identifier: session.user.id,
      maximum: 10,
      windowSeconds: 60 * 60,
    });
    if (!limit.allowed) {
      return {
        error: "Creaste varias promociones. Inténtalo de nuevo más tarde.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { businesses, promotions } = await import("@/db/schema");
    const { and, eq } = await import("drizzle-orm");
    const [business] = await db
      .select({ id: businesses.id, slug: businesses.slug })
      .from(businesses)
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          eq(businesses.ownerId, session.user.id),
        ),
      )
      .limit(1);
    if (!business) {
      return { error: "No tienes permiso para ese negocio.", success: null };
    }

    await db.insert(promotions).values({
      businessId: business.id,
      code: parsed.data.code,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      startsOn: parsed.data.startsOn,
      endsOn: parsed.data.endsOn,
    });

    revalidatePath("/inicio");
    revalidatePath("/negocios");
    revalidatePath(`/${business.slug}`);
    return { error: null, success: "Promoción creada y lista para usar." };
  } catch (error) {
    if (hasPostgresCode(error, "23505")) {
      return {
        error: "Ya existe una promoción con ese código en este negocio.",
        success: null,
      };
    }
    logServerError("No se pudo crear la promoción.", error);
    return {
      error: "No pudimos crear la promoción. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export async function updatePromotionStatusAction(
  _previousState: PromotionActionState,
  formData: FormData,
): Promise<PromotionActionState> {
  const parsed = updatePromotionStatusSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return { error: "No pudimos actualizar la promoción.", success: null };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Inicia sesión para administrar promociones.",
        success: null,
      };
    }
    const limit = await checkRateLimit({
      scope: "update-promotion",
      identifier: session.user.id,
      maximum: 30,
      windowSeconds: 60 * 60,
    });
    if (!limit.allowed) {
      return {
        error: "Hiciste muchos cambios. Inténtalo de nuevo más tarde.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { businesses, promotions } = await import("@/db/schema");
    const { and, eq } = await import("drizzle-orm");
    const [promotion] = await db
      .select({ id: promotions.id, slug: businesses.slug })
      .from(promotions)
      .innerJoin(businesses, eq(promotions.businessId, businesses.id))
      .where(
        and(
          eq(promotions.id, parsed.data.promotionId),
          eq(businesses.ownerId, session.user.id),
        ),
      )
      .limit(1);
    if (!promotion) {
      return { error: "No tienes permiso para esta promoción.", success: null };
    }

    await db
      .update(promotions)
      .set({ active: parsed.data.active })
      .where(eq(promotions.id, promotion.id));

    revalidatePath("/inicio");
    revalidatePath("/negocios");
    revalidatePath(`/${promotion.slug}`);
    return {
      error: null,
      success: parsed.data.active
        ? "Promoción activada."
        : "Promoción pausada.",
    };
  } catch (error) {
    logServerError("No se pudo actualizar la promoción.", error);
    return {
      error: "No pudimos actualizar la promoción. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export async function validatePromotionAction(
  input: unknown,
): Promise<PromotionValidationState> {
  const parsed = validatePromotionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Escribe un código promocional válido.",
      quote: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return { error: "Inicia sesión para aplicar un código.", quote: null };
    }
    const limit = await checkRateLimit({
      scope: "validate-promotion",
      identifier: session.user.id,
      maximum: 20,
      windowSeconds: 60 * 10,
    });
    if (!limit.allowed) {
      return {
        error:
          "Probaste varios códigos. Espera unos minutos e inténtalo de nuevo.",
        quote: null,
      };
    }

    const { db } = await import("@/db");
    const { businesses, promotions, services } = await import("@/db/schema");
    const { and, eq } = await import("drizzle-orm");
    const [result] = await db
      .select({
        businessId: businesses.id,
        timeZone: businesses.timezone,
        startsOn: promotions.startsOn,
        endsOn: promotions.endsOn,
        discountType: promotions.discountType,
        discountValue: promotions.discountValue,
        priceCrc: services.priceCrc,
      })
      .from(promotions)
      .innerJoin(businesses, eq(promotions.businessId, businesses.id))
      .innerJoin(
        services,
        and(
          eq(services.businessId, businesses.id),
          eq(services.id, parsed.data.serviceId),
          eq(services.active, true),
        ),
      )
      .where(
        and(
          eq(promotions.businessId, parsed.data.businessId),
          eq(promotions.code, parsed.data.code),
          eq(promotions.active, true),
        ),
      )
      .limit(1);

    const today = result
      ? getLocalDateForInstant(new Date(), result.timeZone)
      : null;
    if (
      !result ||
      !today ||
      !isPromotionValidOnDate({
        date: today,
        startsOn: result.startsOn,
        endsOn: result.endsOn,
      })
    ) {
      return {
        error: "Este código no es válido o está fuera de su vigencia.",
        quote: null,
      };
    }

    const discount = calculatePromotionDiscount({
      priceCrc: result.priceCrc,
      discountType: result.discountType,
      discountValue: result.discountValue,
    });
    const quote: PromotionQuote = {
      businessId: result.businessId,
      serviceId: parsed.data.serviceId,
      code: parsed.data.code,
      originalPriceCrc: result.priceCrc,
      ...discount,
    };

    return { error: null, quote };
  } catch (error) {
    logServerError("No se pudo validar el código promocional.", error);
    return {
      error: "No pudimos validar el código. Inténtalo de nuevo.",
      quote: null,
    };
  }
}
