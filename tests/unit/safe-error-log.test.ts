import { afterEach, describe, expect, it, vi } from "vitest";
import { logServerError } from "../../src/lib/safe-error-log";

describe("logServerError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("omits error messages that could contain personal or booking data", () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("client@example.test booked at 2026-12-04 10:00");

    logServerError("Could not create appointment", error);

    expect(logger).toHaveBeenCalledWith("Could not create appointment", {
      type: "Error",
    });
    expect(logger.mock.calls.flat().join(" ")).not.toContain(
      "client@example.test",
    );
  });

  it("keeps a safe database error code for diagnostics", () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("sensitive database detail"), {
      code: "23P01",
    });

    logServerError("Could not create appointment", error);

    expect(logger).toHaveBeenCalledWith("Could not create appointment", {
      type: "Error",
      code: "23P01",
    });
  });
});
