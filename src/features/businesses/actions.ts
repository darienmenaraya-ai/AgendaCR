"use server";
import { logServerError } from "@/lib/safe-error-log";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { bookingPolicySchema } from "@/features/businesses/booking-policy-schema";
import { readFormData } from "@/lib/untrusted-input";

const createBusinessSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar 100 caracteres."),
  phone: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar 30 caracteres.")
    .optional()
    .transform((value) => value || null),
  whatsapp: z
    .string()
    .trim()
    .max(30, "El WhatsApp no puede superar 30 caracteres.")
    .optional()
    .transform((value) => value || null),
});

const updateBusinessSchema = createBusinessSchema
  .extend({ businessId: z.uuid() })
  .extend(bookingPolicySchema.shape);

export type CreateBusinessState = {
  error: string | null;
};

export async function createBusinessAction(
  _previousState: CreateBusinessState,
  formData: FormData,
): Promise<CreateBusinessState> {
  const parsed = createBusinessSchema.safeParse(readFormData(formData));

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos ingresados.",
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session) {
      return { error: "Tu sesión terminó. Inicia sesión de nuevo." };
    }

    const { db } = await import("@/db");
    const { businesses, staff } = await import("@/db/schema");
    const id = randomUUID();
    const slugBase = parsed.data.name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${slugBase || "negocio"}-${id.slice(0, 8)}`;

    await db.batch([
      db
        .insert(businesses)
        .values({
          id,
          ownerId: session.user.id,
          name: parsed.data.name,
          slug,
          phone: parsed.data.phone,
          whatsapp: parsed.data.whatsapp,
        })
        .returning({ id: businesses.id }),
      db.insert(staff).values({
        businessId: id,
        userId: session.user.id,
        displayName: session.user.name,
      }),
    ]);
  } catch (error) {
    logServerError("No se pudo crear el negocio.", error);
    return {
      error:
        "No pudimos guardar tu negocio. Inténtalo de nuevo en unos minutos.",
    };
  }

  redirect("/inicio");
}

export type UpdateBusinessState = {
  error: string | null;
  success: string | null;
};

export async function updateBusinessAction(
  _previousState: UpdateBusinessState,
  formData: FormData,
): Promise<UpdateBusinessState> {
  const parsed = updateBusinessSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del negocio.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Tu sesión terminó. Inicia sesión de nuevo.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { businesses } = await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const updated = await db
      .update(businesses)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone,
        whatsapp: parsed.data.whatsapp,
        minimumBookingNoticeMinutes: parsed.data.minimumBookingNoticeMinutes,
        maximumBookingAdvanceDays: parsed.data.maximumBookingAdvanceDays,
        cancellationWindowHours: parsed.data.cancellationWindowHours,
      })
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          eq(businesses.ownerId, session.user.id),
          isNull(businesses.archivedAt),
        ),
      )
      .returning({ id: businesses.id, slug: businesses.slug });

    if (updated.length === 0) {
      return {
        error: "No encontramos el negocio o no tienes permiso para editarlo.",
        success: null,
      };
    }

    revalidatePath("/inicio");
    revalidatePath(`/${updated[0].slug}`);
    return { error: null, success: "Datos del negocio actualizados." };
  } catch (error) {
    logServerError("No se pudieron actualizar los datos del negocio.", error);
    return {
      error: "No pudimos guardar los cambios. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export type BusinessFavoriteState = {
  error: string | null;
  isFavorite: boolean;
};

const toggleBusinessFavoriteSchema = z.strictObject({
  businessId: z.uuid(),
  intent: z.enum(["add", "remove"]),
});

export async function toggleBusinessFavoriteAction(
  previousState: BusinessFavoriteState,
  formData: FormData,
): Promise<BusinessFavoriteState> {
  const parsed = toggleBusinessFavoriteSchema.safeParse(readFormData(formData));
  if (!parsed.success) return previousState;

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Inicia sesión para guardar tus negocios favoritos.",
        isFavorite: previousState.isFavorite,
      };
    }

    const rateLimit = await checkRateLimit({
      scope: "business-favorite",
      identifier: session.user.id,
      maximum: 60,
      windowSeconds: 60,
    });
    if (!rateLimit.allowed) {
      return {
        error:
          "Hiciste muchos cambios. Espera un momento e inténtalo de nuevo.",
        isFavorite: previousState.isFavorite,
      };
    }

    const { db } = await import("@/db");
    const { businesses, businessFavorites, services } =
      await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const [business] = await db
      .select({ id: businesses.id })
      .from(businesses)
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          isNull(businesses.archivedAt),
        ),
      )
      .limit(1);

    if (!business) {
      return {
        error: "Este negocio ya no está disponible para guardar.",
        isFavorite: previousState.isFavorite,
      };
    }

    if (parsed.data.intent === "add") {
      const [activeService] = await db
        .select({ id: services.id })
        .from(services)
        .where(
          and(eq(services.businessId, business.id), eq(services.active, true)),
        )
        .limit(1);
      if (!activeService) {
        return {
          error: "Este negocio ya no ofrece servicios para reservar.",
          isFavorite: previousState.isFavorite,
        };
      }

      await db
        .insert(businessFavorites)
        .values({ userId: session.user.id, businessId: business.id })
        .onConflictDoNothing();
    } else {
      await db
        .delete(businessFavorites)
        .where(
          and(
            eq(businessFavorites.userId, session.user.id),
            eq(businessFavorites.businessId, business.id),
          ),
        );
    }

    revalidatePath("/negocios");
    revalidatePath("/favoritos");
    return { error: null, isFavorite: parsed.data.intent === "add" };
  } catch (error) {
    logServerError("No se pudo actualizar el negocio favorito.", error);
    return {
      error: "No pudimos guardar el cambio. Inténtalo de nuevo.",
      isFavorite: previousState.isFavorite,
    };
  }
}
