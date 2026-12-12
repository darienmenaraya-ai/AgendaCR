"use client";

import { useActionState, useEffect, useState } from "react";
import { z } from "zod";
import { addDaysToLocalDate } from "@/features/availability/availability";

import {
  rescheduleMyAppointmentAction,
  type AppointmentStatusActionState,
} from "@/features/appointments/actions";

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

const initialState: AppointmentStatusActionState = {
  error: null,
  success: null,
};

export function ClientRescheduleForm({
  appointmentId,
  businessId,
  serviceId,
  timeZone,
  maximumBookingAdvanceDays,
  initialDate,
}: {
  appointmentId: string;
  businessId: string;
  serviceId: string;
  timeZone: string;
  maximumBookingAdvanceDays: number;
  initialDate: string;
}) {
  const [state, action, isPending] = useActionState(
    rescheduleMyAppointmentAction,
    initialState,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!isOpen || !date) return;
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
              : "No pudimos consultar los horarios disponibles.",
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
            : "No pudimos consultar los horarios disponibles.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [businessId, date, isOpen, serviceId]);

  const selectedSlot = slots.find(
    (slot) => `${slot.staffId}:${slot.startsAt}` === selectedSlotKey,
  );

  return (
    <div className="mt-4">
      {!isOpen ? (
        <button
          className="h-9 rounded-lg border border-[#cbded2] px-3 text-xs font-semibold text-[#205c4b] transition hover:bg-[#f0f7f2]"
          onClick={() => {
            setIsLoading(true);
            setAvailabilityError(null);
            setIsOpen(true);
          }}
          type="button"
        >
          Reprogramar cita
        </button>
      ) : (
        <div className="rounded-xl border border-[#dce8df] bg-white p-4">
          <p className="text-sm font-semibold">Elige una nueva fecha y hora</p>
          <p className="mt-1 text-xs text-[#52645d]">
            Tu cita actual seguirá activa hasta confirmar un horario nuevo.
          </p>
          <label
            className="mt-4 block text-xs font-medium"
            htmlFor={`reschedule-date-${appointmentId}`}
          >
            Fecha
          </label>
          <input
            className="mt-1 h-10 w-full rounded-lg border border-[#dce5de] px-3 text-sm"
            id={`reschedule-date-${appointmentId}`}
            min={initialDate}
            max={addDaysToLocalDate(initialDate, maximumBookingAdvanceDays)}
            onChange={(event) => {
              setDate(event.target.value);
              setSlots([]);
              setSelectedSlotKey("");
              setIsLoading(true);
              setAvailabilityError(null);
            }}
            type="date"
            value={date}
          />

          <p className="mt-4 text-xs font-medium">Horarios disponibles</p>
          {isLoading ? (
            <p className="mt-2 text-xs text-[#52645d]" role="status">
              Buscando horarios…
            </p>
          ) : availabilityError ? (
            <p className="mt-2 text-xs text-red-700" role="alert">
              {availabilityError}
            </p>
          ) : slots.length === 0 ? (
            <p className="mt-2 text-xs text-[#52645d]">
              No hay horarios libres para esta fecha.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {slots.map((slot) => {
                const key = `${slot.staffId}:${slot.startsAt}`;
                const selected = key === selectedSlotKey;
                return (
                  <button
                    aria-pressed={selected}
                    className={`rounded-lg border p-2 text-left text-xs transition ${selected ? "border-[#205c4b] bg-[#edf6ef]" : "border-[#e1e9e3] hover:border-[#8eb5a0]"}`}
                    key={key}
                    onClick={() => setSelectedSlotKey(key)}
                    type="button"
                  >
                    <span className="block font-semibold">
                      {new Intl.DateTimeFormat("es-CR", {
                        timeZone,
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(new Date(slot.startsAt))}
                    </span>
                    <span className="mt-1 block text-[#52645d]">
                      {slot.staffName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <form action={action} className="mt-4 flex flex-wrap gap-2">
            <input name="appointmentId" type="hidden" value={appointmentId} />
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
            <button
              className="h-9 rounded-lg bg-[#205c4b] px-3 text-xs font-semibold text-white transition hover:bg-[#174a3d] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!selectedSlot || isPending}
              type="submit"
            >
              {isPending ? "Guardando…" : "Confirmar nuevo horario"}
            </button>
            <button
              className="h-9 rounded-lg border border-[#e1e9e3] px-3 text-xs font-semibold"
              onClick={() => setIsOpen(false)}
              type="button"
            >
              Cerrar
            </button>
          </form>
          {state.error && (
            <p className="mt-2 text-xs text-red-700" role="alert">
              {state.error}
            </p>
          )}
          {state.success && (
            <p className="mt-2 text-xs text-[#34735e]" role="status">
              {state.success}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
