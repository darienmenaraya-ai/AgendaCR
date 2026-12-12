import Link from "next/link";

import { ClientCancelButton } from "@/features/appointments/components/client-cancel-button";
import { ClientRescheduleForm } from "@/features/appointments/components/client-reschedule-form";
import { ClientPaymentManager } from "@/features/payments/components/client-payment-manager";
import { BusinessReviewForm } from "@/features/businesses/components/business-review-form";
import type { PaymentRecord } from "@/features/payments/types";

type ClientReview = {
  rating: number;
  comment: string | null;
  createdAt: Date;
};

type ClientAppointment = {
  id: string;
  businessId: string;
  businessSlug: string;
  serviceId: string;
  staffId: string;
  businessName: string;
  timeZone: string;
  cancellationWindowHours: number;
  maximumBookingAdvanceDays: number;
  serviceName: string;
  professionalName: string;
  canRebook: boolean;
  startsAt: Date;
  endsAt: Date;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
  priceCrc: number | null;
  discountCrc: number | null;
  totalPriceCrc: number | null;
  payments: PaymentRecord[];
  review: ClientReview | null;
};

const labels: Record<ClientAppointment["status"], string> = {
  pending: "Pendiente de confirmación",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
  no_show: "No asististe",
};

const currency = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "CRC",
  maximumFractionDigits: 0,
});

export function MyAppointments({
  appointments,
  now,
}: {
  appointments: ClientAppointment[];
  now: Date;
}) {
  return (
    <section className="mt-8 rounded-2xl border border-[#e2eae4] bg-white p-6 shadow-sm sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
          TU AGENDA
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">
          Mis citas
        </h2>
      </div>

      {appointments.length === 0 ? (
        <p className="mt-5 rounded-xl bg-[#f7f9f6] p-4 text-sm text-[#52645d]">
          Todavía no tienes citas. Puedes reservar desde la página pública de un
          negocio.
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {appointments.map((appointment) => {
            const startsAt = new Intl.DateTimeFormat("es-CR", {
              timeZone: appointment.timeZone,
              dateStyle: "medium",
              timeStyle: "short",
            }).format(appointment.startsAt);
            const endsAt = new Intl.DateTimeFormat("es-CR", {
              timeZone: appointment.timeZone,
              timeStyle: "short",
            }).format(appointment.endsAt);
            const cancellationPolicyLabel =
              appointment.cancellationWindowHours === 0
                ? "hasta la hora de la cita"
                : `hasta ${appointment.cancellationWindowHours} ${appointment.cancellationWindowHours === 1 ? "hora" : "horas"} antes`;
            const canCancel =
              (appointment.status === "pending" ||
                appointment.status === "confirmed") &&
              appointment.startsAt.getTime() - now.getTime() >
                appointment.cancellationWindowHours * 60 * 60 * 1_000;
            const canReschedule = canCancel;
            const dateParts = new Intl.DateTimeFormat("en-US", {
              timeZone: appointment.timeZone,
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).formatToParts(now);
            const initialDate = `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}`;

            return (
              <article
                key={appointment.id}
                className="rounded-xl border border-[#e6ede8] bg-[#fbfcfa] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {appointment.serviceName}
                    </p>
                    <p className="mt-1 text-sm text-[#52645d]">
                      {startsAt} – {endsAt}
                    </p>
                    <p className="mt-1 text-xs text-[#52645d]">
                      {appointment.businessName} ·{" "}
                      {appointment.professionalName}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${appointment.status === "pending" ? "bg-[#fff5e8] text-[#99621f]" : appointment.status === "confirmed" ? "bg-[#edf7ef] text-[#34735e]" : "bg-[#f1f2f1] text-[#52645d]"}`}
                  >
                    {labels[appointment.status]}
                  </span>
                </div>
                {appointment.totalPriceCrc !== null && (
                  <div className="mt-3 rounded-lg bg-white p-3 text-xs text-[#52645d]">
                    {appointment.discountCrc ? (
                      <>
                        <p>
                          Precio del servicio:{" "}
                          {currency.format(appointment.priceCrc ?? 0)}
                        </p>
                        <p className="mt-1 text-[#1e5949]">
                          Descuento aplicado: −
                          {currency.format(appointment.discountCrc)}
                        </p>
                      </>
                    ) : null}
                    <p className="mt-1 font-semibold text-[#172b27]">
                      Total de la cita:{" "}
                      {currency.format(appointment.totalPriceCrc)}
                    </p>
                  </div>
                )}
                {canCancel ? (
                  <ClientCancelButton appointmentId={appointment.id} />
                ) : appointment.status === "pending" ||
                  appointment.status === "confirmed" ? (
                  <p className="mt-4 text-xs text-[#52645d]">
                    La cancelación en línea está disponible{" "}
                    {cancellationPolicyLabel}.
                  </p>
                ) : null}
                {canReschedule ? (
                  <ClientRescheduleForm
                    appointmentId={appointment.id}
                    businessId={appointment.businessId}
                    serviceId={appointment.serviceId}
                    timeZone={appointment.timeZone}
                    maximumBookingAdvanceDays={
                      appointment.maximumBookingAdvanceDays
                    }
                    initialDate={initialDate}
                  />
                ) : appointment.status === "pending" ||
                  appointment.status === "confirmed" ? (
                  <p className="mt-2 text-xs text-[#52645d]">
                    La reprogramación en línea está disponible{" "}
                    {cancellationPolicyLabel}.
                  </p>
                ) : null}
                {appointment.status === "completed" &&
                  appointment.canRebook && (
                    <Link
                      className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e5949]"
                      href={`/${appointment.businessSlug}?serviceId=${encodeURIComponent(appointment.serviceId)}&preferredStaffId=${encodeURIComponent(appointment.staffId)}#booking`}
                    >
                      Reservar otra vez
                    </Link>
                  )}
                {appointment.status === "completed" &&
                  (appointment.review ? (
                    <div className="mt-4 rounded-xl border border-[#dce9df] bg-[#f7faf6] p-4">
                      <p className="text-sm font-semibold text-[#1e5949]">
                        Tu reseña · {"★".repeat(appointment.review.rating)}
                        {"☆".repeat(5 - appointment.review.rating)}
                      </p>
                      {appointment.review.comment && (
                        <p className="mt-2 text-sm leading-6 text-[#52645d]">
                          {appointment.review.comment}
                        </p>
                      )}
                    </div>
                  ) : (
                    <BusinessReviewForm appointmentId={appointment.id} />
                  ))}
                {appointment.status !== "cancelled" &&
                  appointment.status !== "no_show" && (
                    <ClientPaymentManager
                      appointmentId={appointment.id}
                      canReport
                      payments={appointment.payments}
                      timeZone={appointment.timeZone}
                    />
                  )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
