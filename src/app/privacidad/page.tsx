import type { Metadata } from "next";
import Link from "next/link";

import { BrandLogo } from "@/components/brand/brand-logo";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description: "Información sobre los datos que usa AgendaCR en su demo.",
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
              Actualizado el 4 de diciembre de 2026
            </p>
          </div>

          <section className="rounded-xl border border-[#ead9a6] bg-[#fff9e8] p-4 text-sm leading-6 text-[#574b2d]">
            AgendaCR es un proyecto de portafolio en desarrollo. Usa datos
            ficticios para explorar la demostración. No ingreses datos reales de
            clientes, contraseñas que uses en otros sitios, información médica,
            referencias reales de SINPE ni otra información confidencial. La
            aplicación todavía no ofrece eliminación de cuentas ni un canal
            dedicado para solicitudes de privacidad.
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
              invitaciones vencidas hace más de 90 días. Las citas, notas
              privadas, reseñas y registros manuales de pagos no tienen todavía
              un plazo automático de eliminación. Tampoco existe una acción para
              borrar una cuenta completa; por eso la demo no debe usarse para
              gestionar información real.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Alcance actual</h2>
            <p className="leading-7 text-[#52645d]">
              Este aviso describe el comportamiento técnico del prototipo y no
              afirma cumplimiento legal ni sustituye asesoría profesional. Antes
              de aceptar datos de clientes reales, el responsable del despliegue
              deberá definir un canal de contacto, revisar los periodos de
              conservación y habilitar un proceso de acceso, corrección y
              eliminación de datos.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
