import { z } from "zod";

export const signUpPasswordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres.")
  .max(128, "La contraseña no puede superar 128 caracteres.")
  .regex(/\p{Lu}/u, "La contraseña debe incluir al menos una mayúscula.")
  .regex(/[0-9]/, "La contraseña debe incluir al menos un número.");

export const signInSchema = z.strictObject({
  email: z.email("Escribe un correo electrónico válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(128, "La contraseña no puede superar 128 caracteres."),
});

export const signUpSchema = signInSchema.extend({
  password: signUpPasswordSchema,
  name: z
    .string()
    .trim()
    .min(2, "Escribe tu nombre (al menos 2 caracteres).")
    .max(80, "El nombre no puede superar 80 caracteres."),
});
