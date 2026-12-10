import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import { BrandLogo } from "@/components/brand/brand-logo";
import { BusinessFavoriteButton } from "@/features/businesses/components/business-favorite-button";

export const metadata: Metadata = {
  title: "Mis favoritos | AgendaCR",
  description: "Consulta los negocios que guardaste en AgendaCR.",
};

export default function FavoritesPage() {
  return (
    <Suspense fallback={<FavoritesLoading />}>
      <FavoriteBusinesses />
    </Suspense>
  );
}

async function FavoriteBusinesses() {
  await connection();
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect(`/iniciar-sesion?callbackURL=${encodeURIComponent("/favoritos")}`);
  }

  const { db } = await import("@/db");
  const { businesses, businessFavorites, services } =
    await import("@/db/schema");
  const favorites = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      createdAt: businessFavorites.createdAt,
    })
    .from(businessFavorites)
    .innerJoin(businesses, eq(businessFavorites.businessId, businesses.id))
    .where(
      and(
        eq(businessFavorites.userId, session.user.id),
        isNull(businesses.archivedAt),
      ),
    )
    .orderBy(desc(businessFavorites.createdAt));
  const activeBusinessIds = favorites.length
    ? await db
        .selectDistinct({ businessId: services.businessId })
        .from(services)
        .where(
          and(
            inArray(
              services.businessId,
              favorites.map(({ id }) => id),
            ),
            eq(services.active, true),
          ),
        )
        .then((rows) => new Set(rows.map(({ businessId }) => businessId)))
    : new Set<string>();

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-[#172b27]">
      <header className="border-b border-[#e8ede8] bg-white/75">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <Link
            href="/inicio"
            aria-label="AgendaCR, ir a mi espacio"
            className="flex items-center"
          >
            <BrandLogo className="h-8 w-auto sm:h-9" />
          </Link>
          <Link
            className="text-sm font-semibold text-[#34735e] hover:underline"
            href="/negocios"
          >
            Explorar negocios
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34735e]">
          TU LISTA PERSONAL
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Mis favoritos
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#52645d]">
          Guarda negocios que quieras volver a consultar. Solo tú puedes ver
          esta lista.
        </p>

        {favorites.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#e2eae4] bg-white p-6 sm:p-8">
            <h2 className="text-xl font-semibold">
              Todavía no guardaste negocios
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#52645d]">
              Explora el directorio y pulsa “Guardar” en los negocios que te
              interesen.
            </p>
            <Link
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b]"
              href="/negocios"
            >
              Explorar negocios
            </Link>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((business) => {
              const isAvailable = activeBusinessIds.has(business.id);
              return (
                <li key={business.id}>
                  <article className="flex h-full flex-col rounded-2xl border border-[#e2eae4] bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#34735e]">
                      {isAvailable
                        ? "NEGOCIO GUARDADO"
                        : "SIN SERVICIOS ACTIVOS"}
                    </p>
                    <div className="mt-3 flex items-start justify-between gap-3">
                      <h2 className="text-xl font-semibold tracking-tight">
                        {business.name}
                      </h2>
                      <BusinessFavoriteButton
                        businessId={business.id}
                        initialIsFavorite
                        isAuthenticated
                      />
                    </div>
                    <p className="mt-2 flex-1 text-sm leading-6 text-[#52645d]">
                      {isAvailable
                        ? "Consulta sus servicios y horarios cuando quieras."
                        : "Este negocio no tiene servicios activos por ahora. Puedes quitarlo de tus favoritos."}
                    </p>
                    <Link
                      className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-[#dce5df] px-4 text-sm font-semibold text-[#35554c] transition hover:bg-[#f1f5f1]"
                      href={`/${business.slug}`}
                    >
                      Ver negocio
                    </Link>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

function FavoritesLoading() {
  return (
    <main className="min-h-screen bg-[#f7f8f5] px-6 py-16 text-[#52645d]">
      Cargando tus favoritos…
    </main>
  );
}
