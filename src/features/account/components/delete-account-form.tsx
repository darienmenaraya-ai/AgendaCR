"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  deleteAccountAction,
  type DeleteAccountState,
} from "@/features/account/actions";
import { authClient } from "@/lib/auth-client";

const initialState: DeleteAccountState = { error: null, success: false };

export function DeleteAccountForm({
  businessCount,
}: {
  businessCount: number;
}) {
  const [state, formAction, pending] = useActionState(
    deleteAccountAction,
    initialState,
  );
  const router = useRouter();

  useEffect(() => {
    if (!state.success) return;
    void authClient
      .signOut()
      .catch(() => undefined)
      .finally(() => {
        router.replace("/?cuenta=eliminada");
        router.refresh();
      });
  }, [router, state.success]);

  return (
    <section className="mt-10 rounded-2xl border border-[#ead2ce] bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#a23d32]">
        ZONA DE RIESGO
      </p>
      <h2 className="mt-2 text-xl font-semibold">Eliminar mi cuenta</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-[#52645d]">
        Se revocará tu acceso, se quitarán tus credenciales y datos privados, y
        tus citas futuras se cancelarán. El historial necesario se conservará
        anonimizado. Esta acción no se puede deshacer.
      </p>
      {businessCount > 0 && (
        <p className="mt-3 max-w-3xl text-sm font-medium leading-6 text-[#8b3329]">
          También se cerrarán y ocultarán {businessCount} negocio
          {businessCount === 1 ? "" : "s"}, se desactivarán sus servicios y se
          cancelarán sus citas futuras. Los montos históricos se conservarán sin
          referencias de pago personales.
        </p>
      )}

      <form action={formAction} className="mt-5 grid max-w-xl gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Contraseña actual
          <input
            autoComplete="current-password"
            className="min-h-11 rounded-xl border border-[#dce5df] px-3 font-normal outline-none focus:border-[#34735e] focus:ring-2 focus:ring-[#34735e]/15"
            name="password"
            required
            type="password"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Para confirmar, escribe <span>ELIMINAR MI CUENTA</span>
          <input
            autoComplete="off"
            className="min-h-11 rounded-xl border border-[#dce5df] px-3 font-normal outline-none focus:border-[#34735e] focus:ring-2 focus:ring-[#34735e]/15"
            name="confirmation"
            required
          />
        </label>
        {state.error && (
          <p className="text-sm font-medium text-[#a23d32]" role="alert">
            {state.error}
          </p>
        )}
        <button
          className="min-h-11 justify-self-start rounded-xl bg-[#a23d32] px-4 text-sm font-semibold text-white transition hover:bg-[#842e26] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={pending || state.success}
          type="submit"
        >
          {pending ? "Eliminando cuenta…" : "Eliminar cuenta y cerrar sesión"}
        </button>
      </form>
    </section>
  );
}
