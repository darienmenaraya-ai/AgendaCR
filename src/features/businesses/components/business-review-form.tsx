"use client";

import { useActionState } from "react";

import {
  createBusinessReviewAction,
  type BusinessReviewActionState,
} from "@/features/businesses/review-actions";

const initialState: BusinessReviewActionState = { error: null, success: null };

export function BusinessReviewForm({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const [state, action, pending] = useActionState(
    createBusinessReviewAction,
    initialState,
  );

  return (
    <form
      action={action}
      className="mt-4 rounded-xl border border-[#e2eae4] bg-white p-4"
    >
      <input name="appointmentId" type="hidden" value={appointmentId} />
      <label
        className="block text-sm font-semibold"
        htmlFor={`rating-${appointmentId}`}
      >
        ¿Cómo fue tu experiencia?
      </label>
      <select
        className="auth-input mt-2 max-w-xs"
        defaultValue="5"
        id={`rating-${appointmentId}`}
        name="rating"
      >
        <option value="5">★★★★★ · Excelente</option>
        <option value="4">★★★★☆ · Muy buena</option>
        <option value="3">★★★☆☆ · Buena</option>
        <option value="2">★★☆☆☆ · Regular</option>
        <option value="1">★☆☆☆☆ · Mala</option>
      </select>
      <label
        className="mt-3 block text-sm font-medium"
        htmlFor={`review-${appointmentId}`}
      >
        Comentario{" "}
        <span className="font-normal text-[#52645d]">(opcional)</span>
      </label>
      <textarea
        className="auth-input mt-2 min-h-20 resize-y"
        id={`review-${appointmentId}`}
        maxLength={1000}
        name="comment"
        placeholder="Comparte detalles que puedan ayudar a otras personas."
      />
      <button
        className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b] disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Publicando…" : "Publicar reseña"}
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
