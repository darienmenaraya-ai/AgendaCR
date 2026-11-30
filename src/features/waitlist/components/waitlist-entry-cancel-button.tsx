"use client";

import { useActionState } from "react";

import {
  cancelWaitlistEntryAction,
  type WaitlistActionState,
} from "@/features/waitlist/actions";

const initialState: WaitlistActionState = { error: null, success: null };

export function WaitlistEntryCancelButton({ entryId }: { entryId: string }) {
  const [state, action, pending] = useActionState(
    cancelWaitlistEntryAction,
    initialState,
  );
  if (state.success) {
    return (
      <p className="mt-2 text-xs text-[#1e5949]" role="status">
        {state.success}
      </p>
    );
  }

  return (
    <form action={action} className="mt-2">
      <input name="entryId" type="hidden" value={entryId} />
      <button
        className="text-xs font-semibold text-[#52645d] underline decoration-[#aabbb0] underline-offset-2 hover:text-[#1e5949] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Quitando…" : "Salir de la lista"}
      </button>
      {state.error && (
        <p className="mt-1 text-xs text-red-700" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
