import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";
import { getErrorMessage, parseProblemDetails } from "../ErrorHandling";

function makeAxiosError(status: number, data: unknown): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = {
    status,
    statusText: "Error",
    headers: {},
    config,
    data,
  } as AxiosResponse;
  return new AxiosError("Request failed", String(status), config, undefined, response);
}

describe("ErrorHandling", () => {
  it("parses RFC 7807 ProblemDetails title, detail, and traceId", () => {
    const err = makeAxiosError(409, {
      title: "Conflict",
      detail: "Property is already rented for the selected dates.",
      traceId: "00-abc123",
    });

    const parsed = parseProblemDetails(err, "Fallback");
    expect(parsed.status).toBe(409);
    expect(parsed.title).toBe("Conflict");
    expect(parsed.message).toBe("Property is already rented for the selected dates.");
    expect(parsed.traceId).toBe("00-abc123");
  });

  it("flattens ASP.NET validation errors dictionary when detail is absent", () => {
    const err = makeAxiosError(400, {
      title: "One or more validation errors occurred.",
      errors: {
        Email: ["Only @gmail.com addresses are allowed."],
        Password: ["Password must be at least 6 characters."],
      },
    });

    const msg = getErrorMessage(err, "Fallback");
    expect(msg).toContain("Only @gmail.com addresses are allowed.");
  });

  it("prefers specific field error over generic ASP.NET validation detail", () => {
    const err = makeAxiosError(400, {
      title: "Validation Failed",
      detail: "One or more validation errors occurred.",
      errors: {
        Amount: ["Penalty amount must be between 0.01 and 1,000,000 EGP."],
      },
    });

    const msg = getErrorMessage(err, "Fallback");
    expect(msg).toBe("Penalty amount must be between 0.01 and 1,000,000 EGP.");
  });

  it("uses fallback message for unknown non-Axios values", () => {
    expect(getErrorMessage(null, "Unable to save changes.")).toBe("Unable to save changes.");
    expect(parseProblemDetails(new Error("Offline failure"), "Fallback").message).toBe(
      "Offline failure"
    );
  });
});
