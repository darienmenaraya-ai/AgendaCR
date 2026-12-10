"use server";
import { logServerError } from "@/lib/safe-error-log";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { findAvailableSlotsForService } from "@/features/availability/queries";
import { getLocalDateForInstant } from "@/features/availability/availability";
import { canRequestBusinessAppointment } from "@/features/appointments/booking-authorization";
import {
  sendAppointmentRequestNotifications,
  sendAppointmentRescheduledNotifications,
  sendAppointmentStatusNotification,
  sendClientCancellationNotification,
} from "@/lib/email";
import {
  createAppointmentSchema,
  cancelMyAppointmentSchema,
  rescheduleMyAppointmentSchema,
  updateAppointmentStatusSchema,
} from "@/features/appointments/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { readFormData } from "@/lib/untrusted-input";
import { hasPostgresCode, hasPostgresConstraint } from "@/lib/postgres-errors";
import { notifyWaitlistForReleasedSlot } from "@/features/waitlist/notifications";
import {
  calculatePromotionDiscount,
  isPromotionValidOnDate,
} from "@/features/promotions/discounts";

export type AppointmentActionState = {
  error: string | null;
  success: string | null;
};

export type AppointmentStatusActionState = {
  error: string | null;
  success: string | null;
};

export async function createAppointmentAction(
  _previousState: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const parsed = createAppointmentSchema.safeParse(readFormData(formData));

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos de la reserva.",
      success: null,
    };
  }

  try {
    const { auth } = await import("@/lib/auth");
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return {
        error: "Inicia sesión para confirmar tu reserva.",
        success: null,
      };
    }

    const limit = await checkRateLimit({
      scope: "create-appointment",
      identifier: session.user.id,
      maximum: 5,
      windowSeconds: 600,
    });
    if (!limit.allowed) {
      return {
        error:
          "Creaste varias solicitudes. Espera unos minutos antes de reservar otra.",
        success: null,
      };
    }

    const startsAt = new Date(parsed.data.startsAt);
    const { db } = await import("@/db");
    const { businesses, staff, user } = await import("@/db/schema");
    const { and, eq, isNull } = await import("drizzle-orm");
    const [business] = await db
      .select({
        id: businesses.id,
        ownerId: businesses.ownerId,
        name: businesses.name,
        timezone: businesses.timezone,
        ownerEmail: user.email,
      })
      .from(businesses)
      .innerJoin(user, eq(businesses.ownerId, user.id))
      .where(
        and(
          eq(businesses.id, parsed.data.businessId),
          isNull(businesses.archivedAt),
        ),
      )
      .limit(1);

    if (!business) {
      return { error: "No encontramos ese negocio.", success: null };
    }

    const [staffMembership] = await db
      .select({ id: staff.id })
      .from(staff)
      .where(
        and(
          eq(staff.businessId, business.id),
          eq(staff.userId, session.user.id),
          eq(staff.active, true),
        ),
      )
      .limit(1);

    if (
      !canRequestBusinessAppointment({
        userId: session.user.id,
        businessOwnerId: business.ownerId,
        isActiveStaffMember: Boolean(staffMembership),
      })
    ) {
      return {
        error:
          "No puedes solicitar una cita en un negocio que administras o donde trabajas.",
        success: null,
      };
    }

    const localDate = getLocalDateForInstant(startsAt, business.timezone);
    if (!localDate) {
      return {
        error: "No pudimos validar la zona horaria del negocio.",
        success: null,
      };
    }

    const availability = await findAvailableSlotsForService({
      businessId: parsed.data.businessId,
      serviceId: parsed.data.serviceId,
      date: localDate,
    });

    if (availability.status !== "ok") {
      if (availability.status === "booking-window-exceeded") {
        return {
          error: `Este negocio permite reservar hasta ${availability.maximumBookingAdvanceDays} días de anticipación.`,
          success: null,
        };
      }
      return { error: "El servicio ya no está disponible.", success: null };
    }

    const requestedSlot = availability.slots.find(
      (slot) =>
        slot.staffId === parsed.data.staffId &&
        slot.startsAt.getTime() === startsAt.getTime(),
    );

    if (!requestedSlot) {
      return {
        error: "Ese horario acaba de cambiar. Elige otro espacio disponible.",
        success: null,
      };
    }

    const { appointments, promotions, services } = await import("@/db/schema");
    const [appointmentDetails] = await db
      .select({
        serviceName: services.name,
        priceCrc: services.priceCrc,
        professionalName: staff.displayName,
      })
      .from(services)
      .innerJoin(staff, eq(staff.id, parsed.data.staffId))
      .where(
        and(
          eq(services.id, parsed.data.serviceId),
          eq(services.businessId, business.id),
          eq(staff.businessId, business.id),
        ),
      )
      .limit(1);

    if (!appointmentDetails) {
      return {
        error: "El servicio o profesional ya no está disponible.",
        success: null,
      };
    }

    let promotionId: string | null = null;
    let discountCrc = 0;
    let totalPriceCrc = appointmentDetails.priceCrc;
    if (parsed.data.promotionCode) {
      const [promotion] = await db
        .select({
          id: promotions.id,
          startsOn: promotions.startsOn,
          endsOn: promotions.endsOn,
          discountType: promotions.discountType,
          discountValue: promotions.discountValue,
        })
        .from(promotions)
        .where(
          and(
            eq(promotions.businessId, business.id),
            eq(promotions.code, parsed.data.promotionCode),
            eq(promotions.active, true),
          ),
        )
        .limit(1);
      const businessToday = getLocalDateForInstant(
        new Date(),
        business.timezone,
      );

      if (
        !promotion ||
        !businessToday ||
        !isPromotionValidOnDate({
          date: businessToday,
          startsOn: promotion.startsOn,
          endsOn: promotion.endsOn,
        })
      ) {
        return {
          error:
            "El código promocional dejó de ser válido. Revisa la promoción o reserva sin el descuento.",
          success: null,
        };
      }

      const discount = calculatePromotionDiscount({
        priceCrc: appointmentDetails.priceCrc,
        discountType: promotion.discountType,
        discountValue: promotion.discountValue,
      });
      promotionId = promotion.id;
      discountCrc = discount.discountCrc;
      totalPriceCrc = discount.totalPriceCrc;
    }
    if (parsed.data.expectedTotalPriceCrc !== totalPriceCrc) {
      return {
        error:
          "El precio cambió mientras preparabas la reserva. Actualiza la página y revisa el total antes de intentarlo de nuevo.",
        success: null,
      };
    }

    const [createdAppointment] = await db
      .insert(appointments)
      .values({
        businessId: business.id,
        serviceId: parsed.data.serviceId,
        staffId: parsed.data.staffId,
        clientId: session.user.id,
        startsAt,
        endsAt: requestedSlot.endsAt,
        priceCrc: appointmentDetails.priceCrc,
        discountCrc,
        totalPriceCrc,
        promotionId,
        status: "pending",
        notes: parsed.data.notes,
      })
      .returning({ id: appointments.id });

    await sendAppointmentRequestNotifications({
      appointmentId: createdAppointment.id,
      businessName: business.name,
      businessOwnerEmail: business.ownerEmail,
      clientName: session.user.name,
      clientEmail: session.user.email,
      professionalName: appointmentDetails.professionalName,
      serviceName: appointmentDetails.serviceName,
      startsAt,
      timeZone: business.timezone,
    });

    revalidatePath("/inicio");
    return {
      error: null,
      success: `Solicitud enviada. El negocio debe confirmar tu cita. Total registrado: ${new Intl.NumberFormat("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 }).format(totalPriceCrc)}.`,
    };
  } catch (error) {
    if (hasPostgresConstraint(error, "appointments_client_active_limit")) {
      return {
        error:
          "Ya tienes 20 citas futuras activas. Cancela una cita antes de reservar otra.",
        success: null,
      };
    }
    if (hasPostgresCode(error, "23P01")) {
      return {
        error: "Ese horario acaba de ser reservado. Elige otro espacio.",
        success: null,
      };
    }

    logServerError("No se pudo crear la cita.", error);
    return {
      error: "No pudimos enviar la solicitud. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export async function updateAppointmentStatusAction(
  _previousState: AppointmentStatusActionState,
  formData: FormData,
): Promise<AppointmentStatusActionState> {
  const parsed = updateAppointmentStatusSchema.safeParse(
    readFormData(formData),
  );
  if (!parsed.success) {
    return { error: "No pudimos actualizar esta cita.", success: null };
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
    const { appointments, businesses, staff } = await import("@/db/schema");
    const { and, eq, inArray, lt, or } = await import("drizzle-orm");
    const currentTime = new Date();
    const ownedBusinesses = await db
      .select({ id: businesses.id })
      .from(businesses)
      .where(eq(businesses.ownerId, session.user.id));
    const businessIds = ownedBusinesses.map(({ id }) => id);
    const ownStaffMemberships = await db
      .select({ id: staff.id })
      .from(staff)
      .where(and(eq(staff.userId, session.user.id), eq(staff.active, true)));
    const ownStaffIds = ownStaffMemberships.map(({ id }) => id);
    if (businessIds.length === 0 && ownStaffIds.length === 0) {
      return {
        error: "No encontramos una agenda que puedas administrar.",
        success: null,
      };
    }

    const allowedFromStatuses: ("pending" | "confirmed")[] =
      parsed.data.status === "confirmed"
        ? ["pending"]
        : parsed.data.status === "cancelled"
          ? ["pending", "confirmed"]
          : ["confirmed"];
    const statusConditions = [
      and(
        eq(appointments.id, parsed.data.appointmentId),
        or(
          ...(businessIds.length
            ? [inArray(appointments.businessId, businessIds)]
            : []),
          ...(ownStaffIds.length
            ? [inArray(appointments.staffId, ownStaffIds)]
            : []),
        ),
        inArray(appointments.status, allowedFromStatuses),
      ),
    ];

    if (
      parsed.data.status === "completed" ||
      parsed.data.status === "no_show"
    ) {
      statusConditions.push(lt(appointments.endsAt, currentTime));
    }

    const updated = await db
      .update(appointments)
      .set({ status: parsed.data.status })
      .where(and(...statusConditions))
      .returning({ id: appointments.id });

    if (updated.length === 0) {
      return {
        error: "La cita ya fue actualizada o no pertenece a tu negocio.",
        success: null,
      };
    }

    if (
      parsed.data.status === "confirmed" ||
      parsed.data.status === "cancelled"
    ) {
      try {
        const { appointments, businesses, services, staff, user } =
          await import("@/db/schema");
        const [appointment] = await db
          .select({
            appointmentId: appointments.id,
            businessName: businesses.name,
            clientName: user.name,
            clientEmail: user.email,
            professionalName: staff.displayName,
            serviceName: services.name,
            startsAt: appointments.startsAt,
            timeZone: businesses.timezone,
          })
          .from(appointments)
          .innerJoin(businesses, eq(appointments.businessId, businesses.id))
          .innerJoin(services, eq(appointments.serviceId, services.id))
          .innerJoin(staff, eq(appointments.staffId, staff.id))
          .innerJoin(user, eq(appointments.clientId, user.id))
          .where(eq(appointments.id, parsed.data.appointmentId))
          .limit(1);

        if (appointment) {
          await sendAppointmentStatusNotification({
            ...appointment,
            status: parsed.data.status,
          });
          if (parsed.data.status === "cancelled") {
            await notifyWaitlistForReleasedSlot({
              appointmentId: appointment.appointmentId,
              releasedStartsAt: appointment.startsAt,
            });
          }
        }
      } catch (error) {
        logServerError(
          "No se pudo preparar la notificación de la cita.",
          error,
        );
      }
    }

    revalidatePath("/inicio");
    return {
      error: null,
      success: appointmentStatusMessage(parsed.data.status),
    };
  } catch (error) {
    logServerError("No se pudo actualizar el estado de la cita.", error);
    return {
      error: "No pudimos actualizar la cita. Inténtalo de nuevo.",
      success: null,
    };
  }
}

function appointmentStatusMessage(
  status: "confirmed" | "cancelled" | "completed" | "no_show",
): string {
  switch (status) {
    case "confirmed":
      return "Cita confirmada.";
    case "cancelled":
      return "Solicitud cancelada.";
    case "completed":
      return "Cita marcada como completada.";
    case "no_show":
      return "Cita marcada como inasistencia.";
  }
}

export async function cancelMyAppointmentAction(
  _previousState: AppointmentStatusActionState,
  formData: FormData,
): Promise<AppointmentStatusActionState> {
  const parsed = cancelMyAppointmentSchema.safeParse(readFormData(formData));
  if (!parsed.success) {
    return { error: "No pudimos cancelar esta cita.", success: null };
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

    const limit = await checkRateLimit({
      scope: "cancel-appointment",
      identifier: session.user.id,
      maximum: 10,
      windowSeconds: 600,
    });
    if (!limit.allowed) {
      return {
        error:
          "Hiciste varias solicitudes de cancelación. Espera unos minutos e inténtalo de nuevo.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { appointments, businesses } = await import("@/db/schema");
    const { and, eq, gt, inArray } = await import("drizzle-orm");
    const [current] = await db
      .select({
        startsAt: appointments.startsAt,
        cancellationWindowHours: businesses.cancellationWindowHours,
      })
      .from(appointments)
      .innerJoin(businesses, eq(appointments.businessId, businesses.id))
      .where(
        and(
          eq(appointments.id, parsed.data.appointmentId),
          eq(appointments.clientId, session.user.id),
          inArray(appointments.status, ["pending", "confirmed"]),
        ),
      )
      .limit(1);
    if (!current) {
      return {
        error: "No encontramos una cita que puedas cancelar.",
        success: null,
      };
    }
    const cancellationCutoff = new Date(
      Date.now() + current.cancellationWindowHours * 60 * 60 * 1_000,
    );
    const updated = await db
      .update(appointments)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(appointments.id, parsed.data.appointmentId),
          eq(appointments.clientId, session.user.id),
          eq(appointments.startsAt, current.startsAt),
          inArray(appointments.status, ["pending", "confirmed"]),
          gt(appointments.startsAt, cancellationCutoff),
        ),
      )
      .returning({ id: appointments.id });

    if (updated.length === 0) {
      return {
        error: `No se pudo cancelar: la cita cambió de estado o faltan menos de ${current.cancellationWindowHours} horas.`,
        success: null,
      };
    }

    try {
      const { appointments, businesses, services, staff, user } =
        await import("@/db/schema");
      const [appointment] = await db
        .select({
          appointmentId: appointments.id,
          businessName: businesses.name,
          professionalName: staff.displayName,
          serviceName: services.name,
          startsAt: appointments.startsAt,
          timeZone: businesses.timezone,
          businessOwnerEmail: user.email,
        })
        .from(appointments)
        .innerJoin(businesses, eq(appointments.businessId, businesses.id))
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .innerJoin(staff, eq(appointments.staffId, staff.id))
        .innerJoin(user, eq(businesses.ownerId, user.id))
        .where(
          and(
            eq(appointments.id, parsed.data.appointmentId),
            eq(appointments.clientId, session.user.id),
          ),
        )
        .limit(1);

      if (appointment) {
        await sendClientCancellationNotification({
          ...appointment,
          clientName: session.user.name,
        });
        await notifyWaitlistForReleasedSlot({
          appointmentId: appointment.appointmentId,
          releasedStartsAt: appointment.startsAt,
        });
      }
    } catch (error) {
      logServerError(
        "No se pudo preparar la notificación de cancelación.",
        error,
      );
    }

    revalidatePath("/inicio");
    return { error: null, success: "Tu cita fue cancelada." };
  } catch (error) {
    logServerError("No se pudo cancelar la cita del cliente.", error);
    return {
      error: "No pudimos cancelar la cita. Inténtalo de nuevo.",
      success: null,
    };
  }
}

export async function rescheduleMyAppointmentAction(
  _previousState: AppointmentStatusActionState,
  formData: FormData,
): Promise<AppointmentStatusActionState> {
  const parsed = rescheduleMyAppointmentSchema.safeParse(
    readFormData(formData),
  );
  if (!parsed.success) {
    return {
      error: "Revisa la fecha y el horario seleccionados.",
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

    const limit = await checkRateLimit({
      scope: "reschedule-appointment",
      identifier: session.user.id,
      maximum: 10,
      windowSeconds: 600,
    });
    if (!limit.allowed) {
      return {
        error:
          "Hiciste varios cambios. Espera unos minutos e inténtalo de nuevo.",
        success: null,
      };
    }

    const { db } = await import("@/db");
    const { appointments, businesses, services, staff, user } =
      await import("@/db/schema");
    const { and, eq, gt, inArray } = await import("drizzle-orm");
    const [current] = await db
      .select({
        id: appointments.id,
        businessId: appointments.businessId,
        serviceId: appointments.serviceId,
        startsAt: appointments.startsAt,
        timeZone: businesses.timezone,
        cancellationWindowHours: businesses.cancellationWindowHours,
        businessName: businesses.name,
        businessOwnerEmail: user.email,
        serviceName: services.name,
        professionalName: staff.displayName,
      })
      .from(appointments)
      .innerJoin(businesses, eq(appointments.businessId, businesses.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .innerJoin(staff, eq(appointments.staffId, staff.id))
      .innerJoin(user, eq(businesses.ownerId, user.id))
      .where(
        and(
          eq(appointments.id, parsed.data.appointmentId),
          eq(appointments.clientId, session.user.id),
          inArray(appointments.status, ["pending", "confirmed"]),
        ),
      )
      .limit(1);

    const cutoff = new Date(
      Date.now() + (current?.cancellationWindowHours ?? 2) * 60 * 60 * 1_000,
    );
    if (!current || current.startsAt <= cutoff) {
      return {
        error: `Solo puedes reprogramar la cita hasta ${current?.cancellationWindowHours ?? 2} horas antes.`,
        success: null,
      };
    }

    const startsAt = new Date(parsed.data.startsAt);
    if (startsAt <= new Date()) {
      return { error: "Elige una fecha y hora futuras.", success: null };
    }
    const localDate = getLocalDateForInstant(startsAt, current.timeZone);
    if (!localDate) {
      return {
        error: "No pudimos calcular la fecha del negocio.",
        success: null,
      };
    }
    const availability = await findAvailableSlotsForService({
      businessId: current.businessId,
      serviceId: current.serviceId,
      date: localDate,
    });
    if (availability.status !== "ok") {
      if (availability.status === "booking-window-exceeded") {
        return {
          error: `Este negocio permite reservar hasta ${availability.maximumBookingAdvanceDays} días de anticipación.`,
          success: null,
        };
      }
      return { error: "El servicio ya no está disponible.", success: null };
    }
    const selectedSlot = availability.slots.find(
      (slot) =>
        slot.staffId === parsed.data.staffId &&
        slot.startsAt.getTime() === startsAt.getTime(),
    );
    if (!selectedSlot) {
      return {
        error: "Ese horario ya no está disponible. Elige otro.",
        success: null,
      };
    }

    const updated = await db
      .update(appointments)
      .set({
        staffId: parsed.data.staffId,
        startsAt,
        endsAt: selectedSlot.endsAt,
      })
      .where(
        and(
          eq(appointments.id, current.id),
          eq(appointments.clientId, session.user.id),
          eq(appointments.startsAt, current.startsAt),
          inArray(appointments.status, ["pending", "confirmed"]),
          gt(appointments.startsAt, cutoff),
        ),
      )
      .returning({ id: appointments.id });

    if (updated.length === 0) {
      return {
        error:
          "La cita cambió mientras la reprogramabas. Actualiza la página e inténtalo de nuevo.",
        success: null,
      };
    }

    await sendAppointmentRescheduledNotifications({
      appointmentId: current.id,
      businessName: current.businessName,
      businessOwnerEmail: current.businessOwnerEmail,
      clientEmail: session.user.email,
      clientName: session.user.name,
      previousProfessionalName: current.professionalName,
      previousStartsAt: current.startsAt,
      professionalName: selectedSlot.staffName,
      serviceName: current.serviceName,
      startsAt,
      timeZone: current.timeZone,
    });
    await notifyWaitlistForReleasedSlot({
      appointmentId: current.id,
      releasedStartsAt: current.startsAt,
    });

    revalidatePath("/inicio");
    return { error: null, success: "Tu cita fue reprogramada." };
  } catch (error) {
    if (hasPostgresCode(error, "23P01")) {
      return {
        error: "Ese horario acaba de ser reservado. Elige otro.",
        success: null,
      };
    }
    logServerError("No se pudo reprogramar la cita.", error);
    return {
      error: "No pudimos reprogramar la cita. Inténtalo de nuevo.",
      success: null,
    };
  }
}
