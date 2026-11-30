"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  toggleBusinessFavoriteAction,
  type BusinessFavoriteState,
} from "@/features/businesses/actions";

export function BusinessFavoriteButton({
  businessId,
  isAuthenticated,
  initialIsFavorite,
}: {
  businessId: string;
  isAuthenticated: boolean;
  initialIsFavorite: boolean;
}) {
  const initialState: BusinessFavoriteState = {
    error: null,
    isFavorite: initialIsFavorite,
  };
  const [state, action, isPending] = useActionState(
    toggleBusinessFavoriteAction,
    initialState,
  );

  if (!isAuthenticated) {
    const callbackURL = encodeURIComponent("/negocios");
    return (
      <Link
        aria-label="Inicia sesión para guardar este negocio en favoritos"
        className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[#dce5df] px-3 text-xs font-semibold text-[#35554c] transition hover:bg-[#f1f5f1]"
        href={`/iniciar-sesion?callbackURL=${callbackURL}`}
        title="Inicia sesión para guardar"
      >
        <HeartIcon filled={false} />
        Guardar
      </Link>
    );
  }

  return (
    <div className="shrink-0">
      <form action={action}>
        <input name="businessId" type="hidden" value={businessId} />
        <input
          name="intent"
          type="hidden"
          value={state.isFavorite ? "remove" : "add"}
        />
        <button
          aria-label={
            state.isFavorite
              ? "Quitar de mis favoritos"
              : "Guardar en mis favoritos"
          }
          aria-pressed={state.isFavorite}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${state.isFavorite ? "border-[#c9dfd0] bg-[#eff7f0] text-[#1e5949]" : "border-[#dce5df] text-[#35554c] hover:bg-[#f1f5f1]"}`}
          disabled={isPending}
          type="submit"
        >
          <HeartIcon filled={state.isFavorite} />
          {isPending ? "Guardando…" : state.isFavorite ? "Guardado" : "Guardar"}
        </button>
      </form>
      {state.error && (
        <p
          className="mt-1 max-w-40 text-right text-[11px] text-red-700"
          role="alert"
        >
          {state.error}
        </p>
      )}
    </div>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill={filled ? "currentColor" : "none"}
      viewBox="0 0 24 24"
    >
      <path
        d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}
