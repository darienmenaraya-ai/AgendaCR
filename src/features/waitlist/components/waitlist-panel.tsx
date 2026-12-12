import { WaitlistEntryCancelButton } from "@/features/waitlist/components/waitlist-entry-cancel-button";
import { getSafeMailtoHref } from "@/lib/safe-mailto";

type ClientWaitlistEntry = {
  id: string;
  businessName: string;
  serviceName: string;
  preferredDate: string;
  lastNotifiedAt: Date | null;
};

type BusinessWaitlistEntry = {
  id: string;
  businessName: string;
  clientName: string;
  clientEmail: string;
  serviceName: string;
  preferredDate: string;
  createdAt: Date;
  lastNotifiedAt: Date | null;
};

export function WaitlistPanel({
  clientEntries,
  businessEntries,
  emailConfigured,
}: {
  clientEntries: ClientWaitlistEntry[];
  businessEntries: BusinessWaitlistEntry[];
  emailConfigured: boolean;
}) {
  if (clientEntries.length === 0 && businessEntries.length === 0) return null;

  return (
    <section className="mt-8 rounded-2xl border border-[#e2eae4] bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34735e]">
        HORARIOS
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">
        Lista de espera
      </h2>

      {clientEntries.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Mis solicitudes</h3>
          <ul className="mt-3 space-y-3">
            {clientEntries.map((entry) => (
              <li
                className="rounded-xl border border-[#e6ede8] bg-[#fbfcfa] p-4"
                key={entry.id}
              >
                <p className="text-sm font-semibold">
                  {entry.serviceName} · {entry.businessName}
                </p>
                <p className="mt-1 text-sm text-[#52645d]">
                  Fecha solicitada: {formatPreferredDate(entry.preferredDate)}
                </p>
                {entry.lastNotifiedAt && (
                  <p className="mt-1 text-xs text-[#1e5949]">
                    Te avisamos que se liberó un horario. Revisa tu correo.
                  </p>
                )}
                <WaitlistEntryCancelButton entryId={entry.id} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {businessEntries.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold">
            Personas interesadas en tu negocio
          </h3>
          {!emailConfigured && (
            <p className="mt-2 rounded-xl border border-[#f0dfbd] bg-[#fffaf0] p-3 text-xs leading-5 text-[#765727]">
              El correo automático está pendiente de configuración. Puedes
              contactar a estas personas manualmente; sus solicitudes siguen
              activas.
            </p>
          )}
          <ul className="mt-3 space-y-3">
            {businessEntries.map((entry) => {
              const mailtoHref = getSafeMailtoHref(entry.clientEmail);
              return (
                <li
                  className="rounded-xl border border-[#e6ede8] bg-[#fbfcfa] p-4"
                  key={entry.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {entry.clientName}
                      </p>
                      <p className="mt-1 text-sm text-[#52645d]">
                        {entry.serviceName} ·{" "}
                        {formatPreferredDate(entry.preferredDate)}
                      </p>
                      {mailtoHref ? (
                        <a
                          className="mt-1 inline-flex text-sm font-medium text-[#34735e] hover:underline"
                          href={mailtoHref}
                        >
                          {entry.clientEmail}
                        </a>
                      ) : (
                        <p className="mt-1 break-all text-sm text-[#52645d]">
                          {entry.clientEmail}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-[#edf7ef] px-2.5 py-1 text-[11px] font-semibold text-[#34735e]">
                      {entry.lastNotifiedAt ? "Aviso enviado" : "En espera"}
                    </span>
                  </div>
                  {entry.lastNotifiedAt && (
                    <p className="mt-2 text-xs text-[#52645d]">
                      Último aviso:{" "}
                      {new Intl.DateTimeFormat("es-CR", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(entry.lastNotifiedAt)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function formatPreferredDate(value: string): string {
  return new Intl.DateTimeFormat("es-CR", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00.000Z`));
}
