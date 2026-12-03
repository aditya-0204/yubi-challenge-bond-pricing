// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/client/App.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const successfulResult = {
  price: "98.1666",
  dirtyPrice: "98.1666",
  accruedInterest: "0",
  yieldRate: "0.06",
  yieldSource: "request",
  macaulayDuration: "1.915",
  modifiedDuration: "1.8066",
  convexity: "5.269",
  saved: false,
};

describe("pricing client flow", () => {
  it("posts the form request, shows loading, then renders API results", async () => {
    let completeRequest: ((response: Response) => void) | undefined;
    const mockFetch = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>((resolve) => { completeRequest = resolve; }));
    vi.stubGlobal("fetch", mockFetch);
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(screen.getByText("Calculating bond price…")).toBeTruthy();
    expect(mockFetch).toHaveBeenCalledWith("/api/price", expect.objectContaining({ method: "POST" }));
    const [, options] = mockFetch.mock.calls[0] ?? [];
    expect(JSON.parse(String(options?.body))).toEqual({
      terms: {
        faceValue: 1000,
        couponRate: 0.05,
        paymentFrequencyPerYear: 2,
        settlementDate: "2026-01-01",
        maturityDate: "2031-01-01",
        dayCountConvention: "ACT/ACT ICMA",
        currency: "INR",
      },
      yieldRate: 0.06,
    });

    completeRequest?.({ ok: true, status: 200, json: async () => successfulResult } as Response);

    expect(await screen.findAllByText("INR 98.1666")).toHaveLength(2);
    expect(screen.getByText("1.915 years")).toBeTruthy();
    expect(screen.queryByText("Calculating bond price…")).toBeNull();
  });

  it("shows an API error and keeps pricing results empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: false,
      status: 422,
      json: async () => ({ error: { code: "VALIDATION_ERROR", message: "Yield is outside the supported range" } }),
    } as Response)));
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Yield is outside the supported range");
    expect(screen.getByText("Price details will appear here when available.")).toBeTruthy();
  });
});
