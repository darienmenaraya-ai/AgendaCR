import { describe, expect, it } from "vitest";

import { sameNeonEndpoint } from "../../scripts/neon-endpoint.mjs";

describe("aislamiento de ramas Neon", () => {
  it("reconoce la conexión agrupada y directa de la misma rama", () => {
    expect(
      sameNeonEndpoint(
        "postgresql://user:secret@ep-demo-pooler.us-east-1.aws.neon.tech/db?sslmode=require",
        "postgresql://user:secret@ep-demo.us-east-1.aws.neon.tech/db?sslmode=require",
      ),
    ).toBe(true);
  });

  it("distingue ramas con identificadores de endpoint distintos", () => {
    expect(
      sameNeonEndpoint(
        "postgresql://user:secret@ep-demo-pooler.us-east-1.aws.neon.tech/db",
        "postgresql://user:secret@ep-tests-pooler.us-east-1.aws.neon.tech/db",
      ),
    ).toBe(false);
  });

  it("no considera iguales hosts que contienen la palabra pooler en otra posición", () => {
    expect(
      sameNeonEndpoint(
        "postgresql://user:secret@ep-pooler-demo.us-east-1.aws.neon.tech/db",
        "postgresql://user:secret@ep-demo.us-east-1.aws.neon.tech/db",
      ),
    ).toBe(false);
  });

  it("normaliza mayúsculas del hostname", () => {
    expect(
      sameNeonEndpoint(
        "postgresql://user:secret@EP-DEMO-pooler.US-EAST-1.AWS.NEON.TECH/db",
        "postgresql://user:secret@ep-demo.us-east-1.aws.neon.tech/db",
      ),
    ).toBe(true);
  });
});
