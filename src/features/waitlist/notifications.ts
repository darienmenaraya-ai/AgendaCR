import { logServerError } from "@/lib/safe-error-log";
import "server-only";

import { and, asc, eq, isNull, lt, ne, or } from "drizzle-orm";

import { findAvailableSlotsForService } from "@/features/availability/queries";
import { getLocalDateForInstant } from "@/features/availability/availability";
import { sendWaitlistAvailabilityNotification } from "@/lib/email";
import { getAppBaseUrl } from "@/lib/app-url";

/** Notify the oldest eligible client after confirming the released slot is still free. */
export async function notifyWaitlistForReleasedSlot({
  appointmentId,
  releasedStartsAt,
}: {
  appointmentId: string;
  releasedStartsAt: Date;
}): Promise<void> {
  try {
    await tryNotifyWaitlistForReleasedSlot({ appointmentId, releasedStartsAt });
  } catch (error) {
    logServerError("No se pudo notificar a la lista de espera.", error);
  }
}

async function tryNotifyWaitlistForReleasedSlot({
  appointmentId,
  releasedStartsAt,
}: {
  appointmentId: string;
  releasedStartsAt: Date;
}): Promise<void> {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return;

  const { db } = await import("@/db");
  const { appointments, businesses, services, user, waitlistEntries } =
    await import("@/db/schema");
  const [releasedAppointment] = await db
    .select({
      businessId: appointments.businessId,
      serviceId: appointments.serviceId,
      clientId: appointments.clientId,
      startsAt: appointments.startsAt,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      timeZone: businesses.timezone,
      serviceName: services.name,
    })
    .from(appointments)
    .innerJoin(businesses, eq(appointments.businessId, businesses.id))
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(eq(appointments.id, appointmentId))
    .limit(1);

  if (!releasedAppointment || releasedStartsAt <= new Date()) return;

  const preferredDate = getLocalDateForInstant(
    releasedStartsAt,
    releasedAppointment.timeZone,
  );
  if (!preferredDate) return;

  const availability = await findAvailableSlotsForService({
    businessId: releasedAppointment.businessId,
    serviceId: releasedAppointment.serviceId,
    date: preferredDate,
  });
  const releasedSlot =
    availability.status === "ok"
      ? availability.slots.find(
          (slot) => slot.startsAt.getTime() === releasedStartsAt.getTime(),
        )
      : undefined;
  if (!releasedSlot) return;

  const quietPeriod = new Date(Date.now() - 24 * 60 * 60 * 1_000);
  const [candidate] = await db
    .select({
      id: waitlistEntries.id,
      clientId: waitlistEntries.clientId,
      clientName: user.name,
      clientEmail: user.email,
      lastNotifiedAt: waitlistEntries.lastNotifiedAt,
    })
    .from(waitlistEntries)
    .innerJoin(user, eq(waitlistEntries.clientId, user.id))
    .where(
      and(
        eq(waitlistEntries.businessId, releasedAppointment.businessId),
        eq(waitlistEntries.serviceId, releasedAppointment.serviceId),
        eq(waitlistEntries.preferredDate, preferredDate),
        ne(waitlistEntries.clientId, releasedAppointment.clientId),
        eq(waitlistEntries.status, "waiting"),
        or(
          isNull(waitlistEntries.lastNotifiedAt),
          lt(waitlistEntries.lastNotifiedAt, quietPeriod),
        ),
      ),
    )
    .orderBy(asc(waitlistEntries.createdAt))
    .limit(1);

  if (!candidate) return;

  const claimedAt = new Date();
  const claimed = await db
    .update(waitlistEntries)
    .set({ lastNotifiedAt: claimedAt })
    .where(
      and(
        eq(waitlistEntries.id, candidate.id),
        eq(waitlistEntries.status, "waiting"),
        or(
          isNull(waitlistEntries.lastNotifiedAt),
          lt(waitlistEntries.lastNotifiedAt, quietPeriod),
        ),
      ),
    )
    .returning({ id: waitlistEntries.id });
  if (!claimed.length) return;

  const baseUrl = getAppBaseUrl();
  const sent = await sendWaitlistAvailabilityNotification({
    waitlistEntryId: candidate.id,
    to: candidate.clientEmail,
    clientName: candidate.clientName,
    businessName: releasedAppointment.businessName,
    businessUrl: new URL(
      `/${releasedAppointment.businessSlug}`,
      baseUrl,
    ).toString(),
    serviceName: releasedAppointment.serviceName,
    staffName: releasedSlot.staffName,
    startsAt: releasedStartsAt,
    timeZone: releasedAppointment.timeZone,
  });

  if (!sent) {
    await db
      .update(waitlistEntries)
      .set({ lastNotifiedAt: candidate.lastNotifiedAt })
      .where(
        and(
          eq(waitlistEntries.id, candidate.id),
          eq(waitlistEntries.lastNotifiedAt, claimedAt),
        ),
      );
  }
}
