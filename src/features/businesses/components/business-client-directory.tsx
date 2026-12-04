"use client";

import { useMemo, useState } from "react";
import { getSafeMailtoHref } from "@/lib/safe-mailto";

import { PrivateClientNoteForm } from "@/features/businesses/components/private-client-note-form";

type BusinessClient = {
  businessId: string;
  businessName: string;
  businessTimeZone: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  completedAppointments: number;
  lastAppointmentAt: string;
  privateNote: string | null;
};

export function BusinessClientDirectory({
  clients,
}: {
  clients: BusinessClient[];
}) {
  const [search, setSearch] = useState("");
  const filteredClients = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-CR");
    if (!query) return clients;

    return clients.filter((client) =>
      [client.clientName, client.clientEmail, client.businessName]
        .join(" ")
        .toLocaleLowerCase("es-CR")
        .includes(query),
    );
  }, [clients, search]);

  if (clients.length === 0) return null;

  return (
    <section
      aria-labelledby="business-client-directory-title"
      className="mt-8 rounded-2xl border border-[#e2eae4] bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
            RELACIÓN CON CLIENTES
          </p>
          <h2
            className="mt-2 text-2xl font-semibold tracking-tight"
            id="business-client-directory-title"
          >
            Clientes
          </h2>
          <p className="mt-1 text-sm text-[#52645d]">
            Consulta las visitas y preferencias de quienes han reservado.
          </p>
        </div>
        <label className="block w-full space-y-1.5 text-xs font-medium text-[#52645d] sm:max-w-sm">
          <span>Buscar cliente o negocio</span>
          <input
            autoComplete="off"
            className="auth-input h-10"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nombre, correo o negocio"
            type="search"
            value={search}
          />
        </label>
      </div>

      <p aria-live="polite" className="mt-5 text-xs text-[#52645d]">
        {filteredClients.length}{" "}
        {filteredClients.length === 1 ? "cliente" : "clientes"}
        {search.trim()
          ? filteredClients.length === 1
            ? " encontrado"
            : " encontrados"
          : filteredClients.length === 1
            ? " registrado"
            : " registrados"}
      </p>
      {clients.length === 200 && (
        <p className="mt-2 text-xs text-[#52645d]">
          Para mantener el panel ágil, se muestran las 200 relaciones
          cliente-negocio con actividad más reciente.
        </p>
      )}

      {filteredClients.length === 0 ? (
        <p className="mt-3 rounded-xl bg-[#f7f9f6] p-4 text-sm text-[#52645d]">
          No hay clientes que coincidan con esa búsqueda.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[#e8eee9]">
          {filteredClients.map((client) => {
            const mailtoHref = getSafeMailtoHref(client.clientEmail);
            return (
              <li
                className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start"
                key={`${client.businessId}:${client.clientId}`}
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-[#172b27]">
                    {client.clientName}
                  </h3>
                  {mailtoHref ? (
                    <a
                      className="mt-1 inline-block break-all text-sm text-[#34735e] hover:underline"
                      href={mailtoHref}
                    >
                      {client.clientEmail}
                    </a>
                  ) : (
                    <p className="mt-1 break-all text-sm text-[#52645d]">
                      {client.clientEmail}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[#52645d]">
                    {client.businessName}
                  </p>
                  <p className="mt-1 text-xs text-[#52645d]">
                    {client.completedAppointments}{" "}
                    {client.completedAppointments === 1
                      ? "visita completada"
                      : "visitas completadas"}
                    {" · Última cita: "}
                    {new Intl.DateTimeFormat("es-CR", {
                      dateStyle: "medium",
                      timeZone: client.businessTimeZone,
                    }).format(new Date(client.lastAppointmentAt))}
                  </p>
                  <div className="mt-3 max-w-2xl">
                    <PrivateClientNoteForm
                      businessId={client.businessId}
                      clientId={client.clientId}
                      note={client.privateNote}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
