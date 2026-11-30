"use client";

import { useActionState, useState } from "react";

import {
  createPromotionAction,
  updatePromotionStatusAction,
  type PromotionActionState,
} from "@/features/promotions/actions";
import type { PromotionDiscountType } from "@/features/promotions/schemas";

export type BusinessPromotion = {
  id: string;
  code: string;
  discountType: PromotionDiscountType;
  discountValue: number;
  startsOn: string | null;
  endsOn: string | null;
  active: boolean;
};

const initialState: PromotionActionState = { error: null, success: null };
const currency = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "CRC",
  maximumFractionDigits: 0,
});

export function PromotionManager({
  businessId,
  promotions,
}: {
  businessId: string;
  promotions: BusinessPromotion[];
}) {
  const [state, action, pending] = useActionState(
    createPromotionAction,
    initialState,
  );
  const [discountType, setDiscountType] =
    useState<PromotionDiscountType>("percentage");

  return (
    <section
      aria-labelledby={`promotions-title-${businessId}`}
      className="mt-8 rounded-2xl border border-[#e2eae4] bg-white p-6 shadow-sm sm:p-8"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
        PROMOCIONES
      </p>
      <h2
        className="mt-2 text-2xl font-semibold tracking-tight"
        id={`promotions-title-${businessId}`}
      >
        Códigos de descuento
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-[#52645d]">
        Crea códigos para tus clientes. Se validan al reservar y el precio queda
        registrado en la cita.
      </p>

      <form
        action={action}
        className="mt-5 space-y-4 rounded-xl bg-[#f7f9f6] p-4"
      >
        <input name="businessId" type="hidden" value={businessId} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5 text-xs font-medium text-[#52645d]">
            <span>Código</span>
            <input
              autoCapitalize="characters"
              autoComplete="off"
              className="auth-input h-10 uppercase"
              maxLength={32}
              name="code"
              placeholder="BIENVENIDA"
              required
            />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#52645d]">
            <span>Tipo de descuento</span>
            <select
              className="auth-input h-10"
              name="discountType"
              onChange={(event) =>
                setDiscountType(event.target.value as PromotionDiscountType)
              }
              value={discountType}
            >
              <option value="percentage">Porcentaje</option>
              <option value="fixed">Monto fijo</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#52645d]">
            <span>
              {discountType === "percentage"
                ? "Porcentaje"
                : "Monto en colones"}
            </span>
            <input
              className="auth-input h-10"
              max={discountType === "percentage" ? 100 : 10_000_000}
              min={1}
              name="discountValue"
              required
              type="number"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#52645d]">
            <span>Válido desde (opcional)</span>
            <input className="auth-input h-10" name="startsOn" type="date" />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#52645d]">
            <span>Válido hasta (opcional)</span>
            <input className="auth-input h-10" name="endsOn" type="date" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1e5949] px-4 text-sm font-semibold text-white transition hover:bg-[#17483b] disabled:cursor-wait disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? "Creando…" : "Crear código"}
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
        <p className="text-xs leading-5 text-[#52645d]">
          Los porcentajes se redondean hacia abajo al colón entero. El código
          puede usarse sin límite mientras esté activo y dentro de su vigencia.
        </p>
      </form>

      {promotions.length > 0 && (
        <ul className="mt-5 divide-y divide-[#e8eee9]">
          {promotions.map((promotion) => (
            <PromotionRow key={promotion.id} promotion={promotion} />
          ))}
        </ul>
      )}
      {promotions.length === 0 && (
        <p className="mt-5 text-sm text-[#52645d]">
          Aún no has creado códigos de descuento.
        </p>
      )}
    </section>
  );
}

function PromotionRow({ promotion }: { promotion: BusinessPromotion }) {
  const [state, action, pending] = useActionState(
    updatePromotionStatusAction,
    initialState,
  );
  const discountLabel =
    promotion.discountType === "percentage"
      ? `${promotion.discountValue}%`
      : currency.format(promotion.discountValue);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div>
        <p className="font-semibold tracking-wide text-[#172b27]">
          {promotion.code}
          <span className="ml-2 font-normal text-[#52645d]">
            · {discountLabel}
          </span>
        </p>
        <p className="mt-1 text-xs text-[#52645d]">
          {promotion.active ? "Activa" : "Pausada"}
          {promotion.startsOn ? ` · Desde ${promotion.startsOn}` : ""}
          {promotion.endsOn ? ` · Hasta ${promotion.endsOn}` : ""}
        </p>
        {state.error && (
          <p className="mt-1 text-xs text-red-700" role="alert">
            {state.error}
          </p>
        )}
      </div>
      <form action={action}>
        <input name="promotionId" type="hidden" value={promotion.id} />
        <input
          name="active"
          type="hidden"
          value={promotion.active ? "false" : "true"}
        />
        <button
          aria-label={`${promotion.active ? "Pausar" : "Activar"} código ${promotion.code}`}
          className="min-h-10 rounded-xl border border-[#dce5df] px-3 text-sm font-semibold text-[#35554c] hover:bg-[#f7f9f6] disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending
            ? "Actualizando…"
            : promotion.active
              ? "Pausar código"
              : "Activar código"}
        </button>
      </form>
      {state.success && (
        <span className="sr-only" role="status">
          {state.success}
        </span>
      )}
    </li>
  );
}
