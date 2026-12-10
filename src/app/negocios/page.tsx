import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { and, asc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { connection } from "next/server";
import { z } from "zod";

import { BrandLogo } from "@/components/brand/brand-logo";
import { BusinessFavoriteButton } from "@/features/businesses/components/business-favorite-button";

export const metadata: Metadata = {
  title: "Encuentra un negocio",
  description:
    "Explora negocios locales, consulta sus servicios y solicita una cita en línea.",
};

type BusinessesDirectoryPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const directorySortSchema = z.enum(["name", "rating", "reviews"]);

const directorySearchSchema = z.strictObject({
  q: z.string().trim().max(80).optional(),
  sort: directorySortSchema,
});

export default function BusinessesDirectoryPage({
  searchParams,
}: BusinessesDirectoryPageProps) {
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
          <Suspense
            fallback={
              <span
                aria-label="Cargando cuenta"
                className="h-5 w-24 animate-pulse rounded bg-[#e8ede8]"
              />
            }
          >
            <DirectoryAccountLink />
          </Suspense>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34735e]">
          RESERVAS LOCALES
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Encuentra un negocio y pide tu cita
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#52645d]">
          Elige un negocio para consultar sus servicios, ver los horarios libres
          y enviar tu solicitud de reserva.
        </p>

        <Suspense fallback={<BusinessesDirectoryLoading />}>
          <BusinessesDirectoryList searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function DirectoryAccountLink() {
  await connection();
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });

  return session ? (
    <nav aria-label="Navegación de cuenta" className="flex items-center gap-4">
      <Link
        className="text-sm font-semibold text-[#34735e] hover:underline"
        href="/favoritos"
      >
        Mis favoritos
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
      href="/iniciar-sesion"
    >
      Iniciar sesión
    </Link>
  );
}

async function BusinessesDirectoryList({
  searchParams,
}: BusinessesDirectoryPageProps) {
  const rawSearchParams = await searchParams;
  const parsedSearch = directorySearchSchema.safeParse({
    ...rawSearchParams,
    sort: rawSearchParams.sort ?? "name",
  });
  const sort = parsedSearch.success ? parsedSearch.data.sort : "name";
  const query = parsedSearch.success ? (parsedSearch.data.q ?? "") : "";

  const { db } = await import("@/db");
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });
  const {
    appointments,
    businesses,
    businessFavorites,
    businessReviews,
    services,
  } = await import("@/db/schema");
  const searchPattern = query ? `%${escapeLikeWildcards(query)}%` : null;
  const filters = searchPattern
    ? and(
        isNull(businesses.archivedAt),
        eq(services.active, true),
        or(
          ilike(businesses.name, searchPattern),
          ilike(services.name, searchPattern),
        ),
      )
    : and(isNull(businesses.archivedAt), eq(services.active, true));
  const publicBusinesses = parsedSearch.success
    ? await db
        .selectDistinct({
          id: businesses.id,
          name: businesses.name,
          slug: businesses.slug,
        })
        .from(businesses)
        .innerJoin(services, eq(services.businessId, businesses.id))
        .where(filters)
        .orderBy(asc(businesses.name))
    : [];
  const savedBusinesses = session
    ? publicBusinesses.length
      ? await db
          .select({ businessId: businessFavorites.businessId })
          .from(businessFavorites)
          .where(
            and(
              eq(businessFavorites.userId, session.user.id),
              inArray(
                businessFavorites.businessId,
                publicBusinesses.map(({ id }) => id),
              ),
            ),
          )
      : []
    : [];
  const favoriteBusinessIds = new Set(
    savedBusinesses.map(({ businessId }) => businessId),
  );
  const businessRatings = publicBusinesses.length
    ? await db
        .select({
          businessId: appointments.businessId,
          average: sql<number>`avg(${businessReviews.rating})::float`,
          count: sql<number>`count(*)::int`,
        })
        .from(businessReviews)
        .innerJoin(
          appointments,
          eq(businessReviews.appointmentId, appointments.id),
        )
        .where(
          and(
            inArray(
              appointments.businessId,
              publicBusinesses.map(({ id }) => id),
            ),
            eq(appointments.status, "completed"),
          ),
        )
        .groupBy(appointments.businessId)
    : [];
  const ratingsByBusinessId = new Map(
    businessRatings.map(({ businessId, average, count }) => [
      businessId,
      { average, count },
    ]),
  );
  const sortedBusinesses = [...publicBusinesses].sort((left, right) => {
    const leftRating = ratingsByBusinessId.get(left.id);
    const rightRating = ratingsByBusinessId.get(right.id);

    if (sort === "rating") {
      return (
        (rightRating?.average ?? 0) - (leftRating?.average ?? 0) ||
        (rightRating?.count ?? 0) - (leftRating?.count ?? 0) ||
        left.name.localeCompare(right.name, "es")
      );
    }

    if (sort === "reviews") {
      return (
        (rightRating?.count ?? 0) - (leftRating?.count ?? 0) ||
        (rightRating?.average ?? 0) - (leftRating?.average ?? 0) ||
        left.name.localeCompare(right.name, "es")
      );
    }

    return left.name.localeCompare(right.name, "es");
  });

  return (
    <>
      <form
        action="/negocios"
        className="mt-8 flex flex-col gap-3 rounded-2xl border border-[#e2eae4] bg-white p-4 sm:flex-row sm:items-end sm:p-5"
        method="get"
        role="search"
      >
        <label className="min-w-0 flex-1 space-y-2 text-sm font-medium">
          <span>Busca por negocio o servicio</span>
          <input
            autoComplete="off"
            className="auth-input"
            defaultValue={query}
            maxLength={80}
            name="q"
            placeholder="Ej. barbería, corte de cabello"
            type="search"
          />
        </label>
        <label className="space-y-2 text-sm font-medium sm:w-52">
          <span>Ordenar por</span>
          <select className="auth-input" defaultValue={sort} name="sort">
            <option value="name">Nombre A–Z</option>
            <option value="rating">Mejor calificados</option>
            <option value="reviews">Más reseñas</option>
          </select>
        </label>
        <div className="flex gap-2">
          <button
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b] sm:flex-none"
            type="submit"
          >
            Buscar
          </button>
          {(query || sort !== "name") && (
            <Link
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[#dce5df] px-4 text-sm font-semibold text-[#35554c] transition hover:bg-[#f1f5f1] sm:flex-none"
              href="/negocios"
            >
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {!parsedSearch.success ? (
        <p className="mt-4 text-sm text-red-700" role="alert">
          La búsqueda debe ser texto de hasta 80 caracteres. Inténtalo de nuevo.
        </p>
      ) : query && publicBusinesses.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-[#e2eae4] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            No encontramos resultados para “{query}”
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#52645d]">
            Prueba con otro nombre de negocio o servicio.
          </p>
        </section>
      ) : publicBusinesses.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-[#e2eae4] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            Aún no hay negocios listos para reservar
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#52645d]">
            Cuando un negocio publique sus servicios, aparecerá aquí para que
            puedas consultar sus horarios y pedir una cita.
          </p>
          <Link
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-[#dce5df] px-4 text-sm font-semibold text-[#35554c] transition hover:bg-[#f1f5f1]"
            href="/"
          >
            Volver al inicio
          </Link>
        </section>
      ) : (
        <>
          <p className="mt-6 text-sm text-[#52645d]" aria-live="polite">
            {query
              ? `Resultados para “${query}” · ${publicBusinesses.length} ${publicBusinesses.length === 1 ? "negocio" : "negocios"}`
              : `${publicBusinesses.length} ${publicBusinesses.length === 1 ? "negocio disponible" : "negocios disponibles"}`}
          </p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedBusinesses.map((business) => (
              <li key={business.id}>
                <article className="flex h-full flex-col rounded-2xl border border-[#e2eae4] bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#34735e]">
                    NEGOCIO DISPONIBLE
                  </p>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <h2 className="text-xl font-semibold tracking-tight">
                      {business.name}
                    </h2>
                    <BusinessFavoriteButton
                      businessId={business.id}
                      initialIsFavorite={favoriteBusinessIds.has(business.id)}
                      isAuthenticated={Boolean(session)}
                    />
                  </div>
                  <p className="mt-2 text-sm text-[#52645d]">
                    {ratingsByBusinessId.has(business.id) ? (
                      <>
                        <span className="font-semibold text-[#1e5949]">
                          ★{" "}
                          {ratingsByBusinessId
                            .get(business.id)
                            ?.average.toFixed(1)}
                        </span>{" "}
                        · {ratingsByBusinessId.get(business.id)?.count}{" "}
                        {ratingsByBusinessId.get(business.id)?.count === 1
                          ? "reseña"
                          : "reseñas"}
                      </>
                    ) : (
                      "Aún sin reseñas"
                    )}
                  </p>
                  <p className="mt-2 flex-1 text-sm leading-6 text-[#52645d]">
                    Consulta los servicios y escoge el horario que mejor te
                    funcione.
                  </p>
                  <Link
                    aria-label={`Ver servicios y reservar en ${business.name}`}
                    className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e5949]"
                    href={`/${business.slug}`}
                  >
                    Ver servicios y horarios
                    <span aria-hidden="true" className="ml-2">
                      →
                    </span>
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function escapeLikeWildcards(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function BusinessesDirectoryLoading() {
  return (
    <p className="mt-9 text-sm text-[#52645d]" role="status">
      Cargando negocios disponibles…
    </p>
  );
}
