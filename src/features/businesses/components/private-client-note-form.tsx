"use client";

import { useActionState } from "react";

import {
  updateBusinessClientNoteAction,
  type BusinessClientNoteActionState,
} from "@/features/businesses/client-note-actions";

const initialState: BusinessClientNoteActionState = {
  error: null,
  success: null,
};

export function PrivateClientNoteForm({
  businessId,
  clientId,
  note,
}: {
  businessId: string;
  clientId: string;
  note: string | null;
}) {
  const [state, action, pending] = useActionState(
    updateBusinessClientNoteAction,
    initialState,
  );

  return (
    <details className="mt-4 rounded-xl border border-[#e2eae4] bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[#35554c]">
        Nota privada{note ? " · guardada" : ""}
      </summary>
      <form action={action} className="space-y-3 border-t border-[#edf1ed] p-4">
        <input name="businessId" type="hidden" value={businessId} />
        <input name="clientId" type="hidden" value={clientId} />
        <label className="block space-y-2 text-sm font-medium">
          <span>Solo tú y el equipo de este negocio pueden ver esta nota.</span>
          <textarea
            aria-describedby="private-client-note-privacy"
            className="auth-input min-h-24 resize-y"
            defaultValue={note ?? ""}
            maxLength={1000}
            name="note"
            placeholder="Preferencias, indicaciones o detalles útiles para próximas visitas."
          />
          <span
            className="block text-xs font-normal text-[#8a5b18]"
            id="private-client-note-privacy"
          >
            Guarda solo información necesaria. No incluyas datos médicos,
            financieros ni otra información sensible.
          </span>
          <span className="block text-xs font-normal text-[#52645d]">
            Si lo dejas vacío y guardas, se eliminará la nota.
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b] disabled:cursor-wait disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? "Guardando…" : "Guardar nota"}
          </button>
          {state.error && (
            <p className="text-sm text-red-700" role="alert">
              {state.error}
            </p>
          )}
          {state.success && (
            <p className="text-sm text-[#1e5949]" role="status">
              {state.success}
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
