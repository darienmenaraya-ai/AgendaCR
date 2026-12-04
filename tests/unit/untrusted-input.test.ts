import { describe, expect, it } from "vitest";

import { readFormData, readSearchParams } from "../../src/lib/untrusted-input";

describe("lectura estricta de entradas", () => {
  it("conserva campos de formulario únicos como texto", () => {
    const formData = new FormData();
    formData.set("name", "AgendaCR");

    expect(readFormData(formData)).toEqual({ name: "AgendaCR" });
  });

  it("rechaza campos repetidos en formularios", () => {
    const formData = new FormData();
    formData.append("status", "confirmed");
    formData.append("status", "cancelled");

    expect(readFormData(formData)).toBeNull();
  });

  it("omite solo los metadatos de transporte reservados por Next.js", () => {
    const formData = new FormData();
    formData.set("businessId", "business-id");
    formData.set("$ACTION_KEY", "framework-metadata");

    expect(readFormData(formData)).toEqual({ businessId: "business-id" });
  });

  it("puede limitar un formulario a los nombres de campo esperados", () => {
    const formData = new FormData();
    formData.set("businessId", "business-id");
    formData.set("isAdmin", "true");

    expect(readFormData(formData, new Set(["businessId"]))).toBeNull();
  });

  it("rechaza archivos en formularios de texto", () => {
    const formData = new FormData();
    formData.set("name", new File(["payload"], "payload.txt"));

    expect(readFormData(formData)).toBeNull();
  });

  it("rechaza parámetros de URL repetidos", () => {
    const searchParams = new URLSearchParams(
      "businessId=first&businessId=second",
    );

    expect(readSearchParams(searchParams)).toBeNull();
  });

  it("conserva parámetros únicos para validarlos con el esquema estricto", () => {
    const searchParams = new URLSearchParams("businessId=123&date=2026-12-04");

    expect(readSearchParams(searchParams)).toEqual({
      businessId: "123",
      date: "2026-12-04",
    });
  });
});
