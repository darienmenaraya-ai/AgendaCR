import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { BookingForm } from "@/features/appointments/components/booking-form";
import { getLocalDateForInstant } from "@/features/availability/availability";

type PublicBusinessPageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const bookingPrefillSchema = z.object({
  serviceId: z.uuid().optional(),
  preferredStaffId: z.uuid().optional(),
});

const getPublicBusiness = cache(async (slug: string) => {
  const { db } = await import("@/db");
  const { businesses } = await import("@/db/schema");
  const [business] = await db
    .select({
      id: businesses.id,
      ownerId: businesses.ownerId,
      name: businesses.name,
      slug: businesses.slug,
      timezone: businesses.timezone,
      minimumBookingNoticeMinutes: businesses.minimumBookingNoticeMinutes,
      cancellationWindowHours: businesses.cancellationWindowHours,
      phone: businesses.phone,
      whatsapp: businesses.whatsapp,
    })
    .from(businesses)
    .where(eq(businesses.slug, slug))
    .limit(1);

  return business ?? null;
});

export async function generateMetadata({
  params,
}: PublicBusinessPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const business = await getPublicBusiness(slug);

  if (!business) {
    return {
      title: "Negocio no encontrado",
      robots: { index: false, follow: false },
    };
  }

  const title = `Reservas en ${business.name}`;
  const description = `Consulta servicios, disponibilidad y solicita tu cita en línea con ${business.name}.`;
  const url = `/${business.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: "AgendaCR",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default function PublicBusinessPage({
  params,
  searchParams,
}: PublicBusinessPageProps) {
  return (
    <Suspense fallback={<PublicPageLoading />}>
      <PublicBusinessContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PublicBusinessContent({
  params,
  searchParams,
}: PublicBusinessPageProps) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  const prefill = bookingPrefillSchema.safeParse({
    serviceId:
      typeof query?.serviceId === "string" ? query.serviceId : undefined,
    preferredStaffId:
      typeof query?.preferredStaffId === "string"
        ? query.preferredStaffId
        : undefined,
  });
  const business = await getPublicBusiness(slug);
  if (!business) notFound();

  const { db } = await import("@/db");
  const { appointments, businessReviews, services } =
    await import("@/db/schema");
  const activeServices = await db
    .select({
      id: services.id,
      name: services.name,
      durationMinutes: services.durationMinutes,
      priceCrc: services.priceCrc,
    })
    .from(services)
    .where(
      and(eq(services.businessId, business.id), eq(services.active, true)),
    );
  const publicServices = activeServices;
  const [reviewSummary] = await db
    .select({
      average: sql<number>`coalesce(avg(${businessReviews.rating}), 0)::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(businessReviews)
    .innerJoin(appointments, eq(businessReviews.appointmentId, appointments.id))
    .where(
      and(
        eq(appointments.businessId, business.id),
        eq(appointments.status, "completed"),
      ),
    );
  const recentReviews = await db
    .select({
      appointmentId: businessReviews.appointmentId,
      rating: businessReviews.rating,
      comment: businessReviews.comment,
      createdAt: businessReviews.createdAt,
    })
    .from(businessReviews)
    .innerJoin(appointments, eq(businessReviews.appointmentId, appointments.id))
    .where(
      and(
        eq(appointments.businessId, business.id),
        eq(appointments.status, "completed"),
      ),
    )
    .orderBy(desc(businessReviews.createdAt))
    .limit(8);
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });
  const { staff } = await import("@/db/schema");
  const [staffMembership] = session
    ? await db
        .select({ id: staff.id })
        .from(staff)
        .where(
          and(
            eq(staff.businessId, business.id),
            eq(staff.userId, session.user.id),
            eq(staff.active, true),
          ),
        )
        .limit(1)
    : [];
  const isBusinessMember =
    session?.user.id === business.ownerId || Boolean(staffMembership);
  const today = getLocalDateForInstant(new Date(), business.timezone);
  const whatsappDigits = business.whatsapp?.replace(/\D/g, "") ?? "";
  const whatsappNumber =
    whatsappDigits.length === 8
      ? `506${whatsappDigits}`
      : whatsappDigits.length === 11 && whatsappDigits.startsWith("506")
        ? whatsappDigits
        : null;

  if (!today) {
    return (
      <p className="p-8 text-center">
        No pudimos cargar el horario de este negocio.
      </p>
    );
  }

  const callbackURL = `/${business.slug}`;
  const signInURL = `/iniciar-sesion?callbackURL=${encodeURIComponent(callbackURL)}`;
  const signUpURL = `/registro?callbackURL=${encodeURIComponent(callbackURL)}`;

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-[#172b27]">
      <header className="border-b border-[#e8ede8] bg-white/75">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 sm:px-10">
          <Link
            href="/"
            aria-label="AgendaCR, inicio"
            className="flex items-center"
          >
            <BrandLogo className="h-8 w-auto sm:h-9" />
          </Link>
          {session ? (
            <nav
              aria-label="Navegación de cuenta"
              className="flex items-center gap-4"
            >
              <Link
                className="text-sm font-semibold text-[#34735e] hover:underline"
                href="/negocios"
              >
                Explorar negocios
              </Link>
              <Link
                className="text-sm font-semibold text-[#34735e] hover:underline"
                href="/inicio"
              >
                Mi espacio
              </Link>
            </nav>
          ) : (
            <Link
              className="text-sm font-semibold text-[#34735e] hover:underline"
              href={signInURL}
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34735e]">
            RESERVA EN LÍNEA
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            {business.name}
          </h1>
          <div
            className="mt-3 flex items-center gap-2 text-sm"
            aria-label={`${reviewSummary.average.toFixed(1)} de 5, ${reviewSummary.count} reseñas verificadas`}
          >
            {reviewSummary.count > 0 ? (
              <>
                <span className="font-semibold text-[#1e5949]">
                  ★ {reviewSummary.average.toFixed(1)}
                </span>
                <span className="text-[#52645d]">
                  · {reviewSummary.count}{" "}
                  {reviewSummary.count === 1
                    ? "reseña verificada"
                    : "reseñas verificadas"}
                </span>
              </>
            ) : (
              <span className="text-[#52645d]">
                Aún sin reseñas verificadas
              </span>
            )}
          </div>
          <p className="mt-4 max-w-lg leading-7 text-[#52645d]">
            Escoge el servicio y el horario que mejor se ajuste a tu día. Las
            horas se muestran en la zona horaria del negocio.
          </p>
          {business.phone && (
            <p className="mt-6 text-sm text-[#52645d]">
              Teléfono: {business.phone}
            </p>
          )}
          {whatsappNumber && (
            <a
              className="mt-2 inline-flex text-sm font-semibold text-[#34735e] hover:underline"
              href={`https://wa.me/${whatsappNumber}`}
              rel="noreferrer"
              target="_blank"
            >
              Escribir por WhatsApp
            </a>
          )}

          <div className="mt-10">
            <h2 className="text-sm font-semibold">Servicios disponibles</h2>
            {publicServices.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[#e2eae4] bg-white p-4 text-sm text-[#52645d]">
                Este negocio todavía no ha publicado servicios.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {publicServices.map((service) => (
                  <li
                    key={service.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#e2eae4] bg-white p-4"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {service.name}
                      </span>
                      <span className="mt-1 block text-xs text-[#52645d]">
                        {service.durationMinutes} minutos
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-[#1e5949]">
                      {new Intl.NumberFormat("es-CR", {
                        style: "currency",
                        currency: "CRC",
                        maximumFractionDigits: 0,
                      }).format(service.priceCrc)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <section className="mt-10" aria-labelledby="business-reviews-title">
            <h2 className="text-sm font-semibold" id="business-reviews-title">
              Opiniones de clientes
            </h2>
            {recentReviews.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[#e2eae4] bg-white p-4 text-sm text-[#52645d]">
                Las reseñas aparecerán aquí después de que clientes completen
                una cita.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {recentReviews.map((review) => (
                  <li
                    className="rounded-xl border border-[#e2eae4] bg-white p-4"
                    key={review.appointmentId}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className="text-sm font-semibold text-[#1e5949]"
                        aria-label={`${review.rating} de 5 estrellas`}
                      >
                        {"★".repeat(review.rating)}
                        {"☆".repeat(5 - review.rating)}
                      </span>
                      <span className="text-xs text-[#52645d]">
                        Cliente verificado
                      </span>
                    </div>
                    {review.comment && (
                      <p className="mt-2 text-sm leading-6 text-[#52645d]">
                        {review.comment}
                      </p>
                    )}
                    <time
                      className="mt-2 block text-xs text-[#718078]"
                      dateTime={review.createdAt.toISOString()}
                    >
                      {new Intl.DateTimeFormat("es-CR", {
                        dateStyle: "medium",
                      }).format(review.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section
          className="h-fit rounded-[24px] border border-[#e2eae4] bg-white p-5 shadow-[0_18px_60px_rgba(30,67,55,0.08)] sm:p-8"
          id="booking"
        >
          {isBusinessMember ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
                TU NEGOCIO
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Aquí administras, no reservas
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#52645d]">
                Esta página es el perfil público de tu negocio. Para revisar y
                gestionar sus citas, abre tu espacio de trabajo.
              </p>
              <Link
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b]"
                href="/inicio"
              >
                Ir a mi espacio
              </Link>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
                ELIGE TU ESPACIO
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Solicita una cita
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#52645d]">
                {publicServices.length === 0
                  ? "Este negocio todavía no tiene servicios para reservar."
                  : session
                    ? "Selecciona un horario libre y envía tu solicitud al negocio."
                    : "Puedes consultar los servicios y sus precios. Para solicitar una cita necesitas una cuenta."}
              </p>
              <p className="mt-2 text-xs leading-5 text-[#52645d]">
                {business.minimumBookingNoticeMinutes === 0
                  ? "Este negocio no requiere anticipación mínima para reservar. "
                  : `Este negocio requiere ${business.minimumBookingNoticeMinutes} minutos de anticipación. `}
                Las citas se pueden cancelar o reprogramar{" "}
                {business.cancellationWindowHours === 0
                  ? "hasta la hora de la cita."
                  : `hasta ${business.cancellationWindowHours} ${business.cancellationWindowHours === 1 ? "hora" : "horas"} antes.`}
              </p>

              {session ? (
                publicServices.length > 0 ? (
                  <div className="mt-7">
                    <BookingForm
                      businessId={business.id}
                      services={publicServices}
                      timeZone={business.timezone}
                      today={today}
                      assistantConfigured={Boolean(process.env.AI_API_KEY)}
                      initialServiceId={
                        prefill.success &&
                        publicServices.some(
                          (service) => service.id === prefill.data.serviceId,
                        )
                          ? prefill.data.serviceId
                          : undefined
                      }
                      preferredStaffId={
                        prefill.success &&
                        publicServices.some(
                          (service) => service.id === prefill.data.serviceId,
                        )
                          ? prefill.data.preferredStaffId
                          : undefined
                      }
                    />
                  </div>
                ) : (
                  <p className="mt-7 rounded-xl border border-[#e2eae4] bg-[#f7f9f6] p-4 text-sm leading-6 text-[#52645d]">
                    Vuelve más adelante o contacta directamente al negocio para
                    consultar sus servicios.
                  </p>
                )
              ) : publicServices.length > 0 ? (
                <div className="mt-7 space-y-4">
                  <button
                    className="flex h-12 w-full cursor-not-allowed items-center justify-center rounded-xl bg-[#e5ebe7] px-5 text-sm font-semibold text-[#718078]"
                    disabled
                    type="button"
                  >
                    Solicitar una cita
                  </button>
                  <div
                    className="rounded-xl border border-[#dce9df] bg-[#f7faf6] p-4"
                    role="note"
                  >
                    <p className="text-sm leading-6 text-[#52645d]">
                      Para solicitar una cita necesitas tener una cuenta e
                      iniciar sesión. Si todavía no estás registrado, crea tu
                      cuenta gratis.
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      <Link
                        className="flex min-h-11 items-center justify-center rounded-xl bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b]"
                        href={signUpURL}
                      >
                        Crear una cuenta
                      </Link>
                      <Link
                        className="flex min-h-11 items-center justify-center rounded-xl border border-[#dce5df] bg-white px-4 text-sm font-semibold text-[#35554c] transition hover:bg-[#f1f5f1]"
                        href={signInURL}
                      >
                        Iniciar sesión
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-7 rounded-xl border border-[#e2eae4] bg-[#f7f9f6] p-4 text-sm leading-6 text-[#52645d]">
                  Las reservas estarán disponibles cuando el negocio publique
                  sus servicios.
                </p>
              )}
            </>
          )}
        </section>
      </section>
      <footer className="mx-auto max-w-6xl px-6 py-7 text-xs text-[#52645d] sm:px-10">
        Reservas organizadas con AgendaCR · Costa Rica
      </footer>
    </main>
  );
}

function PublicPageLoading() {
  return (
    <main className="min-h-screen bg-[#f7f8f5] px-6 py-16 text-[#52645d]">
      Cargando perfil del negocio…
    </main>
  );
}
