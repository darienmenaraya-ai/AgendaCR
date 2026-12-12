import { describe, expect, it } from "vitest";

import { signInSchema, signUpSchema } from "../../src/lib/auth-validation";

const validAccount = {
  email: "cliente@example.com",
  name: "Cliente Demo",
};

describe("política de contraseñas", () => {
  it("permite a cuentas existentes iniciar sesión con la longitud anterior", () => {
    expect(
      signInSchema.safeParse({
        email: validAccount.email,
        password: "clave123",
      }).success,
    ).toBe(true);
  });

  it("requiere al menos 8 caracteres, una mayúscula y un número al registrarse", () => {
    expect(
      signUpSchema.safeParse({
        ...validAccount,
        password: "abc123",
      }).success,
    ).toBe(false);

    expect(
      signUpSchema.safeParse({
        ...validAccount,
        password: "Clave123",
      }).success,
    ).toBe(true);
  });

  it("limita las contraseñas a 128 caracteres sin truncarlas", () => {
    expect(
      signUpSchema.safeParse({
        ...validAccount,
        password: `A${"a".repeat(126)}1`,
      }).success,
    ).toBe(true);

    expect(
      signUpSchema.safeParse({
        ...validAccount,
        password: `A${"a".repeat(127)}1`,
      }).success,
    ).toBe(false);

    expect(
      signInSchema.safeParse({
        email: validAccount.email,
        password: "a".repeat(129),
      }).success,
    ).toBe(false);
  });
});
