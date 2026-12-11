"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { authClient } from "@/lib/auth-client";
import { signInSchema, signUpSchema } from "@/lib/auth-validation";
import { getSafeCallbackURL } from "@/lib/safe-callback-url";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registrationProcessed, setRegistrationProcessed] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const passwordRequirements = [
    { label: "8+ caracteres", met: passwordValue.length >= 8 },
    { label: "Una mayúscula", met: /\p{Lu}/u.test(passwordValue) },
    { label: "Un número", met: /[0-9]/.test(passwordValue) },
  ];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const callbackURL = getSafeCallbackURL(
      new URLSearchParams(window.location.search),
      window.location.origin,
    );
    setIsPending(true);

    try {
      let result;

      if (isSignUp) {
        const values = signUpSchema.safeParse({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
        });

        if (!values.success) {
          setErrorMessage(
            values.error.issues[0]?.message ??
              "Revisa los datos e inténtalo de nuevo.",
          );
          return;
        }

        result = await authClient.signUp.email({
          ...values.data,
          callbackURL: new URL(callbackURL, window.location.origin).toString(),
        });
      } else {
        const values = signInSchema.safeParse({
          email: formData.get("email"),
          password: formData.get("password"),
        });

        if (!values.success) {
          setErrorMessage(
            values.error.issues[0]?.message ??
              "Revisa los datos e inténtalo de nuevo.",
          );
          return;
        }

        result = await authClient.signIn.email({
          ...values.data,
          callbackURL: new URL(callbackURL, window.location.origin).toString(),
        });
      }

      if (result.error) {
        if (!isSignUp && result.error.status === 403) {
          setErrorMessage(
            "Tu correo todavía no está verificado. Si los datos son correctos, solicitamos un enlace nuevo. Revisa tu bandeja de entrada y spam.",
          );
          return;
        }

        setErrorMessage(
          isSignUp
            ? "No pudimos crear la cuenta. Revisa el correo y usa una contraseña de al menos 8 caracteres, con una mayúscula y un número. En producción tampoco puede aparecer en filtraciones conocidas."
            : "El correo o la contraseña no coinciden. Inténtalo de nuevo.",
        );
        return;
      }

      if (isSignUp && result.data?.token === null) {
        setRegistrationProcessed(true);
        return;
      }

      router.push(callbackURL);
      router.refresh();
    } catch {
      setErrorMessage(
        "No fue posible conectar. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setIsPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7f6] px-4 py-10 text-[#172b27] sm:px-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_24px_80px_rgba(28,54,47,0.12)] lg:min-h-[650px] lg:grid-cols-[0.92fr_1.08fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#163e35] p-10 text-white lg:flex xl:p-12">
          <div className="absolute -right-28 -top-24 size-80 rounded-full border border-white/10" />
          <div className="absolute -bottom-36 -left-20 size-96 rounded-full border border-white/10" />
          <Link
            href="/"
            aria-label="AgendaCR, inicio"
            className="relative flex items-center"
          >
            <BrandLogo className="h-10 w-auto" variant="dark" />
          </Link>

          <div className="relative max-w-sm">
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.18em] text-[#b9e6c9]">
              Tu tiempo, mejor organizado
            </p>
            <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight xl:text-[46px]">
              Cada cita en su lugar. Cada día, más sencillo.
            </h1>
            <p className="mt-5 max-w-sm text-base leading-7 text-white/70">
              Una agenda clara para los negocios que hacen grande a Costa Rica.
            </p>
          </div>

          <div className="relative flex items-center gap-3 text-sm text-white/70">
            <span className="flex -space-x-2">
              <span className="grid size-8 place-items-center rounded-full border-2 border-[#163e35] bg-[#f3c9a8] text-xs text-[#543925]">
                CR
              </span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-[#163e35] bg-[#b9e6c9] text-xs text-[#163e35]">
                ✓
              </span>
            </span>
            Hecha para negocios locales
          </div>
        </section>

        <section className="flex items-center justify-center px-6 py-10 sm:px-12 lg:px-14">
          <div className="w-full max-w-md">
            <Link
              href="/"
              aria-label="AgendaCR, inicio"
              className="mb-10 flex items-center lg:hidden"
            >
              <BrandLogo className="h-8 w-auto" />
            </Link>
            <p className="text-sm font-medium text-[#34735e]">
              {isSignUp ? "EMPIEZA GRATIS" : "QUÉ BUENO VERTE"}
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[34px]">
              {isSignUp ? "Crea tu cuenta" : "Inicia sesión"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#52645d]">
              {isSignUp
                ? "Organiza tus citas y dedica más tiempo a tus clientes."
                : "Ingresa para continuar con tu agenda."}
            </p>

            {registrationProcessed && (
              <div
                aria-live="polite"
                className="mt-8 rounded-2xl border border-[#dce8df] bg-[#f7f9f6] p-5"
                role="status"
              >
                <h3 className="font-semibold text-[#172b27]">
                  Solicitud procesada
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#52645d]">
                  Si se creó una cuenta, ya puedes iniciar sesión con esos
                  datos. Si el correo requiere verificación, revisa tu bandeja y
                  spam. Si ya tenías una cuenta, usa tu contraseña anterior.
                </p>
                <Link
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e5949]"
                  href="/iniciar-sesion"
                >
                  Ir a iniciar sesión
                </Link>
              </div>
            )}
            {!registrationProcessed && (
              <form
                className="mt-8 space-y-5"
                onSubmit={handleSubmit}
                noValidate
              >
                {isSignUp && (
                  <label className="block space-y-2 text-sm font-medium">
                    <span>Nombre completo</span>
                    <input
                      autoComplete="name"
                      className="auth-input"
                      name="name"
                      placeholder="María Rodríguez"
                      required
                    />
                  </label>
                )}
                <label className="block space-y-2 text-sm font-medium">
                  <span>Correo electrónico</span>
                  <input
                    autoComplete="email"
                    className="auth-input"
                    name="email"
                    placeholder="tu@correo.com"
                    required
                    type="email"
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium">
                  <span>Contraseña</span>
                  <input
                    autoComplete={
                      isSignUp ? "new-password" : "current-password"
                    }
                    className="auth-input"
                    minLength={8}
                    name="password"
                    placeholder={
                      isSignUp ? "Crea una contraseña segura" : "Tu contraseña"
                    }
                    required
                    type="password"
                    value={passwordValue}
                    onChange={(event) =>
                      setPasswordValue(event.currentTarget.value)
                    }
                    aria-describedby={
                      isSignUp ? "password-requirements" : undefined
                    }
                  />
                  {isSignUp && (
                    <div
                      className="rounded-xl border border-[#e1ebe4] bg-[#f7faf7] px-3.5 py-3"
                      id="password-requirements"
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#52645d]">
                          Requisitos de seguridad
                        </span>
                        <span className="text-[11px] text-[#839089]">
                          Se marcan al cumplirlos
                        </span>
                      </div>
                      <ul className="flex flex-wrap gap-x-4 gap-y-2">
                        {passwordRequirements.map((requirement) => (
                          <li
                            className={`inline-flex items-center gap-1.5 text-xs transition-colors duration-200 ${
                              requirement.met
                                ? "text-[#1e5949]"
                                : "text-[#75827b]"
                            }`}
                            key={requirement.label}
                          >
                            <span
                              aria-hidden="true"
                              className={`grid size-4 place-items-center rounded-full border text-[10px] font-bold transition-colors duration-200 ${
                                requirement.met
                                  ? "border-[#1e5949] bg-[#1e5949] text-white"
                                  : "border-[#cbd7cf] bg-white text-transparent"
                              }`}
                            >
                              ✓
                            </span>
                            {requirement.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </label>

                {errorMessage && (
                  <p
                    aria-live="polite"
                    className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                    role="alert"
                  >
                    {errorMessage}
                  </p>
                )}

                <button
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[#1e5949] px-5 text-sm font-semibold text-white transition hover:bg-[#17483b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e5949] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isPending}
                  type="submit"
                >
                  {isPending
                    ? "Un momento…"
                    : isSignUp
                      ? "Crear cuenta"
                      : "Entrar a mi cuenta"}
                </button>
              </form>
            )}

            {!registrationProcessed && (
              <p className="mt-7 text-center text-sm text-[#52645d]">
                {isSignUp ? "¿Ya tienes cuenta?" : "¿Primera vez en AgendaCR?"}{" "}
                <Link
                  className="font-semibold text-[#1e5949] hover:underline"
                  href={isSignUp ? "/iniciar-sesion" : "/registro"}
                  onClick={(event) => {
                    const returnTo = getSafeCallbackURL(
                      new URLSearchParams(window.location.search),
                      window.location.origin,
                    );
                    if (returnTo !== "/inicio") {
                      event.preventDefault();
                      const nextPath = isSignUp
                        ? "/iniciar-sesion"
                        : "/registro";
                      router.push(
                        `${nextPath}?callbackURL=${encodeURIComponent(returnTo)}`,
                      );
                    }
                  }}
                >
                  {isSignUp ? "Inicia sesión" : "Crea una cuenta"}
                </Link>
              </p>
            )}
            <p className="mt-10 text-center text-xs leading-5 text-[#52645d]">
              Antes de usar AgendaCR, lee nuestro{" "}
              <Link
                className="font-semibold text-[#34735e] underline underline-offset-2"
                href="/privacidad"
              >
                aviso de privacidad
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
