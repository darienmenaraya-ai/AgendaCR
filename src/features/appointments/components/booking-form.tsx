"use client";

import { useActionState, useEffect, useState } from "react";
import { z } from "zod";

import {
  createAppointmentAction,
  type AppointmentActionState,
} from "@/features/appointments/actions";
import { validatePromotionAction } from "@/features/promotions/actions";
import type { PromotionValidationState } from "@/features/promotions/schemas";
import { BookingAssistant } from "@/features/ai-assistant/components/booking-assistant";
import { WaitlistSignup } from "@/features/waitlist/components/waitlist-signup";
import { addDaysToLocalDate } from "@/features/availability/availability";

type PublicService = {
  id: string;
  name: string;
  durationMinutes: number;
  priceCrc: number;
};

type AvailableSlot = {
  staffId: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
};

const availabilityResponseSchema = z.strictObject({
  date: z.iso.date(),
  timeZone: z.string(),
  slots: z.array(
    z.strictObject({
      staffId: z.uuid(),
      staffName: z.string(),
      startsAt: z.iso.datetime({ offset: true }),
      endsAt: z.iso.datetime({ offset: true }),
    }),
  ),
});

const initialState: AppointmentActionState = { error: null, success: null };
const initialPromotionState: PromotionValidationState = {
  error: null,
  quote: null,
};
const currency = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "CRC",
  maximumFractionDigits: 0,
});

export function BookingForm({
  businessId,
  services,
  timeZone,
  today,
  maximumBookingAdvanceDays,
  assistantConfigured,
  initialServiceId,
  preferredStaffId: initialPreferredStaffId,
}: {
  businessId: string;
  services: PublicService[];
  timeZone: string;
  today: string;
  maximumBookingAdvanceDays: number;
  assistantConfigured: boolean;
  initialServiceId?: string;
  preferredStaffId?: string;
}) {
  const [state, action, isPending] = useActionState(
    createAppointmentAction,
    initialState,
  );
  const [serviceId, setServiceId] = useState(
    initialServiceId &&
      services.some((service) => service.id === initialServiceId)
      ? initialServiceId
      : (services[0]?.id ?? ""),
  );
  const [preferredStaffId, setPreferredStaffId] = useState(
    initialPreferredStaffId ?? "",
  );
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [isLoadingSlots, setIsLoadingSlots] = useState(true);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );
  const [promotionCode, setPromotionCode] = useState("");
  const [promotionState, setPromotionState] =
    useState<PromotionValidationState>(initialPromotionState);
  const [isCheckingPromotion, setIsCheckingPromotion] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ businessId, serviceId, date });
    fetch(`/api/availability?${query}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json();
        if (!response.ok) {
          const errorSchema = z.strictObject({ error: z.string() });
          const parsedError = errorSchema.safeParse(body);
          throw new Error(
            parsedError.success
              ? parsedError.data.error
              : "No pudimos consultar los espacios disponibles.",
          );
        }
        const parsed = availabilityResponseSchema.safeParse(body);
        if (!parsed.success) {
          throw new Error(
            "Recibimos una respuesta de disponibilidad inválida.",
          );
        }
        setSlots(parsed.data.slots);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        setAvailabilityError(
          error instanceof Error
            ? error.message
            : "No pudimos consultar los espacios disponibles.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingSlots(false);
      });

    return () => controller.abort();
  }, [businessId, date, serviceId]);

  const selectedSlot = slots.find(
    (slot) => `${slot.staffId}:${slot.startsAt}` === selectedSlotKey,
  );
  const visibleSlots = preferredStaffId
    ? slots.filter((slot) => slot.staffId === preferredStaffId)
    : slots;
  const selectedService = services.find((service) => service.id === serviceId);
  const normalizedPromotionCode = promotionCode.trim().toUpperCase();
  const activePromotionQuote =
    promotionState.quote?.businessId === businessId &&
    promotionState.quote.serviceId === serviceId &&
    promotionState.quote.code === normalizedPromotionCode
      ? promotionState.quote
      : null;
  const shouldShowWaitlist =
    !isLoadingSlots && !availabilityError && slots.length === 0;

  async function validatePromotion() {
    if (!normalizedPromotionCode) {
      setPromotionState({
        error: "Escribe el código que te compartió el negocio.",
        quote: null,
      });
      return;
    }

    setIsCheckingPromotion(true);
    try {
      setPromotionState(
        await validatePromotionAction({
          businessId,
          serviceId,
          code: normalizedPromotionCode,
        }),
      );
    } catch {
      setPromotionState({
        error: "No pudimos validar el código. Inténtalo de nuevo.",
        quote: null,
      });
    } finally {
      setIsCheckingPromotion(false);
    }
  }

  if (state.success) {
    return (
      <section
        aria-labelledby="booking-success-title"
        aria-live="polite"
        className="rounded-2xl border border-[#cce5d2] bg-[#f0f8f1] p-6 sm:p-8"
        role="status"
      >
        <span className="grid size-11 place-items-center rounded-full bg-[#d9f0de] text-lg text-[#1e5949]">
          ✓
        </span>
        <h3
          className="mt-4 text-xl font-semibold text-[#1e5949]"
          id="booking-success-title"
        >
          Solicitud enviada
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#526b60]">{state.success}</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-6">
        <input name="businessId" type="hidden" value={businessId} />
        <input name="serviceId" type="hidden" value={serviceId} />
        <input
          name="staffId"
          type="hidden"
          value={selectedSlot?.staffId ?? ""}
        />
        <input
          name="startsAt"
          type="hidden"
          value={selectedSlot?.startsAt ?? ""}
        />
        <input
          name="expectedTotalPriceCrc"
          type="hidden"
          value={
            activePromotionQuote?.totalPriceCrc ??
            selectedService?.priceCrc ??
            ""
          }
        />
        <input
          name="promotionCode"
          type="hidden"
          value={activePromotionQuote?.code ?? ""}
        />

        <label className="block space-y-2 text-sm font-medium">
          <span>Elige un servicio</span>
          <select
            className="auth-input"
            onChange={(event) => {
              setPromotionState(initialPromotionState);
              setSelectedSlotKey("");
              setPreferredStaffId("");
              setAvailabilityError(null);
              setSlots([]);
              setIsLoadingSlots(true);
              setServiceId(event.target.value);
            }}
            value={serviceId}
          >
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} · {service.durationMinutes} min ·{" "}
                {currency.format(service.priceCrc)}
              </option>
            ))}
          </select>
        </label>

        <label className="block max-w-xs space-y-2 text-sm font-medium">
          <span>Fecha</span>
          <input
            className="auth-input"
            min={today}
            max={addDaysToLocalDate(today, maximumBookingAdvanceDays)}
            onChange={(event) => {
              setSelectedSlotKey("");
              setAvailabilityError(null);
              setSlots([]);
              setIsLoadingSlots(true);
              setDate(event.target.value);
            }}
            type="date"
            value={date}
          />
          <span className="block text-xs font-normal text-[#52645d]">
            Puedes reservar hasta {maximumBookingAdvanceDays} dÃ­as de
            anticipaciÃ³n.
          </span>
        </label>

        {initialPreferredStaffId && (
          <label className="block max-w-md space-y-2 text-sm font-medium">
            <span>Profesional</span>
            <select
              className="auth-input"
              onChange={(event) => {
                setSelectedSlotKey("");
                setPreferredStaffId(event.target.value);
              }}
              value={preferredStaffId}
            >
              <option value={initialPreferredStaffId}>
                El mismo profesional de la cita anterior
              </option>
              <option value="">Cualquier profesional</option>
            </select>
          </label>
        )}

        <BookingAssistant
          businessId={businessId}
          date={date}
          isConfigured={assistantConfigured}
          serviceId={serviceId}
          serviceName={selectedService?.name ?? "el servicio"}
        />

        <div className="rounded-xl border border-[#e2eae4] bg-[#f7f9f6] p-4">
          <div className="space-y-2 text-sm font-medium">
            <label htmlFor="booking-promotion-code">
              <span>Código promocional (opcional)</span>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                autoCapitalize="characters"
                autoComplete="off"
                className="auth-input h-11 uppercase"
                id="booking-promotion-code"
                maxLength={32}
                onChange={(event) => {
                  setPromotionCode(event.target.value);
                  setPromotionState(initialPromotionState);
                }}
                placeholder="Escribe tu código"
                value={promotionCode}
              />
              <button
                className="min-h-11 shrink-0 rounded-xl border border-[#cddbd1] px-4 text-sm font-semibold text-[#35554c] transition hover:bg-white disabled:cursor-wait disabled:opacity-60"
                disabled={isCheckingPromotion || !selectedService}
                onClick={validatePromotion}
                type="button"
              >
                {isCheckingPromotion ? "Validando…" : "Aplicar código"}
              </button>
            </div>
          </div>
          {promotionState.error && (
            <p className="mt-2 text-sm text-red-700" role="alert">
              {promotionState.error}
            </p>
          )}
          {activePromotionQuote && (
            <div aria-live="polite" className="mt-3 text-sm" role="status">
              <p className="font-semibold text-[#1e5949]">
                Código aplicado: {activePromotionQuote.code}
              </p>
              <p className="mt-1 text-[#52645d]">
                Ahorras {currency.format(activePromotionQuote.discountCrc)}.
                Total de la cita:{" "}
                {currency.format(activePromotionQuote.totalPriceCrc)}.
              </p>
            </div>
          )}
        </div>

        <fieldset aria-busy={isLoadingSlots}>
          <legend className="text-sm font-medium">Horarios disponibles</legend>
          {isLoadingSlots ? (
            <p
              aria-live="polite"
              className="mt-3 text-sm text-[#52645d]"
              role="status"
            >
              Buscando espacios…
            </p>
          ) : availabilityError ? (
            <p className="mt-3 text-sm text-red-700" role="alert">
              {availabilityError}
            </p>
          ) : visibleSlots.length === 0 ? (
            <div>
              <p
                aria-live="polite"
                className="mt-3 text-sm text-[#52645d]"
                role="status"
              >
                {slots.length > 0 && preferredStaffId
                  ? "El profesional de tu cita anterior no tiene espacios ese día. Prueba con cualquier profesional o elige otra fecha."
                  : "No hay espacios disponibles para este día. Prueba con otra fecha."}
              </p>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {visibleSlots.map((slot) => {
                const key = `${slot.staffId}:${slot.startsAt}`;
                const isSelected = key === selectedSlotKey;
                return (
                  <label
                    key={key}
                    className={`cursor-pointer rounded-xl border px-3 py-3 text-left transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#34735e] ${isSelected ? "border-[#1e5949] bg-[#edf7ef] ring-1 ring-[#1e5949]" : "border-[#dfe7e1] bg-white hover:border-[#8ab69c]"}`}
                  >
                    <input
                      checked={isSelected}
                      className="sr-only"
                      onChange={() => setSelectedSlotKey(key)}
                      type="radio"
                      value={key}
                    />
                    <span className="block text-sm font-semibold text-[#30453e]">
                      {new Intl.DateTimeFormat("es-CR", {
                        timeZone,
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(new Date(slot.startsAt))}
                    </span>
                    <span className="mt-1 block truncate text-xs text-[#52645d]">
                      {slot.staffName}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        <label className="block space-y-2 text-sm font-medium">
          <span>
            Nota para el negocio{" "}
            <span className="font-normal text-[#52645d]">(opcional)</span>
          </span>
          <textarea
            aria-describedby="booking-notes-privacy"
            className="auth-input h-24 resize-y py-3"
            maxLength={500}
            name="notes"
            placeholder="¿Hay algo que debamos saber?"
          />
          <span
            className="block text-xs font-normal text-[#8a5b18]"
            id="booking-notes-privacy"
          >
            Escribe solo lo necesario para la cita. No incluyas datos médicos,
            financieros ni otra información sensible.
          </span>
        </label>

        {state.error && (
          <p
            aria-live="polite"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {state.error}
          </p>
        )}
        <button
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e5949] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={
            !selectedSlot || isPending || isLoadingSlots || isCheckingPromotion
          }
          type="submit"
        >
          {isPending
            ? "Enviando solicitud…"
            : selectedService
              ? `Solicitar cita · ${currency.format(activePromotionQuote?.totalPriceCrc ?? selectedService.priceCrc)}`
              : "Solicitar cita"}
        </button>
        <p className="text-center text-xs leading-5 text-[#52645d]">
          La solicitud queda pendiente hasta que el negocio confirme tu cita.
        </p>
      </form>
      {shouldShowWaitlist && (
        <WaitlistSignup
          businessId={businessId}
          key={`${serviceId}-${date}`}
          preferredDate={date}
          serviceId={serviceId}
        />
      )}
    </div>
  );
}
