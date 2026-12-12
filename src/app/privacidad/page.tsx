import type { Metadata } from "next";
import Link from "next/link";

import { BrandLogo } from "@/components/brand/brand-logo";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description:
    "Información sobre los datos que AgendaCR procesa y cómo se eliminan.",
  robots: { index: true, follow: true },
};

export default function PrivacyNoticePage() {
  return (
    <main className="min-h-screen bg-[#f7f8f5] px-5 py-8 text-[#172b27] sm:px-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-4 border-b border-[#e2eae4] pb-5">
          <Link href="/" aria-label="AgendaCR, inicio">
            <BrandLogo className="h-8 w-auto" />
          </Link>
          <Link
            className="text-sm font-semibold text-[#34735e] hover:underline"
            href="/"
          >
            Volver al inicio
          </Link>
        </header>

        <article className="mt-10 space-y-8 rounded-2xl border border-[#e2eae4] bg-white p-6 shadow-sm sm:p-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34735e]">
              INFORMACIÓN DEL PROYECTO
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Aviso de privacidad
            </h1>
            <p className="mt-3 text-sm text-[#64766f]">
              Actualizado el 10 de diciembre de 2026
            </p>
          </div>

          <section className="rounded-xl border border-[#ead9a6] bg-[#fff9e8] p-4 text-sm leading-6 text-[#574b2d]">
            AgendaCR es un proyecto de portafolio con funciones interactivas y
            una base de datos compartida para demostración. No está operado como
            un servicio comercial ni ofrece garantías de disponibilidad. Evita
            reutilizar contraseñas o escribir información médica, financiera o
            especialmente sensible en notas y referencias de pago.
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Datos que puede guardar</h2>
            <p className="leading-7 text-[#52645d]">
              Si usas una cuenta, AgendaCR guarda tu nombre, correo y una
              contraseña protegida mediante hash. Better Auth también guarda
              sesiones y puede registrar la dirección IP y el navegador para
              mantener la sesión. Al usar las funciones del producto, se pueden
              guardar negocios, servicios, horarios, citas, notas privadas,
              reseñas, favoritos, solicitudes de lista de espera e invitaciones
              de equipo. El registro manual de pagos conserva monto, estado y
              referencia escrita por el usuario; no procesa transferencias.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Para qué se usan</h2>
            <p className="leading-7 text-[#52645d]">
              Esos datos permiten iniciar sesión, administrar negocios y citas,
              evitar reservas simultáneas, mostrar reseñas verificadas,
              gestionar invitaciones y proteger el servicio contra abuso. Los
              identificadores usados para limitar solicitudes se guardan como
              HMAC; la tabla de límites no conserva el correo ni la IP en texto
              plano.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">
              Servicios externos opcionales
            </h2>
            <ul className="list-disc space-y-2 pl-5 leading-7 text-[#52645d]">
              <li>Neon aloja la base de datos del proyecto.</li>
              <li>
                Resend recibe datos de contacto y detalles necesarios para un
                correo solo si se configura el envío de notificaciones.
              </li>
              <li>
                OpenAI recibe la conversación y el contexto de servicio,
                negocio, fecha y disponibilidad solo si se configura la clave y
                se usa el asistente. No escribas información personal en sus
                mensajes.
              </li>
              <li>
                En entorno de producción, Better Auth consulta Have I Been Pwned
                al establecer contraseñas: envía únicamente los primeros cinco
                caracteres del hash SHA-1 de la contraseña, nunca la contraseña
                ni el hash completo.
              </li>
              <li>
                Si el proyecto se aloja en Vercel, ese proveedor procesa las
                solicitudes necesarias para servir la aplicación.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Plazos y eliminación</h2>
            <p className="leading-7 text-[#52645d]">
              Las sesiones duran hasta siete días y los enlaces de verificación
              una hora. El sistema limpia de forma gradual sesiones y
              verificaciones vencidas, contadores de abuso con más de 24 horas e
              invitaciones vencidas hace más de 90 días. Desde el panel, una
              persona puede eliminar su cuenta confirmando su contraseña. La
              aplicación revoca sus sesiones y credenciales, borra sus datos
              privados y cancela sus citas futuras. Si era propietaria, cierra y
              oculta sus negocios y cancela sus citas futuras. El historial
              necesario para conservar la integridad de citas y pagos permanece
              anonimizado; las referencias de pago se sustituyen y las notas
              privadas se eliminan.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Alcance actual</h2>
            <p className="leading-7 text-[#52645d]">
              Este aviso describe el comportamiento técnico del proyecto y no
              afirma cumplimiento legal ni sustituye asesoría profesional. La
              base de datos de demostración puede ser reiniciada o modificada
              durante el desarrollo, por lo que no debe usarse como archivo
              comercial de largo plazo.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
