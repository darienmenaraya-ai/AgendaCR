"use client";

import { useActionState } from "react";

import {
  joinWaitlistAction,
  type WaitlistActionState,
} from "@/features/waitlist/actions";

const initialState: WaitlistActionState = { error: null, success: null };

export function WaitlistSignup({
  businessId,
  serviceId,
  preferredDate,
}: {
  businessId: string;
  serviceId: string;
  preferredDate: string;
}) {
  const [state, action, pending] = useActionState(
    joinWaitlistAction,
    initialState,
  );

  return (
    <form
      action={action}
      className="mt-3 rounded-xl border border-[#dce9df] bg-[#f7faf6] p-4"
    >
      <input name="businessId" type="hidden" value={businessId} />
      <input name="serviceId" type="hidden" value={serviceId} />
      <input name="preferredDate" type="hidden" value={preferredDate} />
      <p className="text-sm font-semibold text-[#30453e]">
        ¿Quieres que te avisemos si se libera un espacio?
      </p>
      <p className="mt-1 text-xs leading-5 text-[#52645d]">
        Te pondremos en la lista para este servicio y esta fecha. El aviso no
        reserva el horario.
      </p>
      <button
        className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl border border-[#1e5949] px-4 text-sm font-semibold text-[#1e5949] transition hover:bg-white disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Agregando…" : "Unirme a la lista de espera"}
      </button>
      {state.error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="mt-2 text-sm text-[#1e5949]" role="status">
          {state.success}
        </p>
      )}
    </form>
  );
}
