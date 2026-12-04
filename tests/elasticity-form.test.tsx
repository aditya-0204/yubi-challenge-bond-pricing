// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ElasticityForm } from "../src/client/ElasticityForm.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ElasticityForm", () => {
  it("validates observations, shows loading, and renders the API result", async () => {
    let completeRequest: ((response: Response) => void) | undefined;
    const mockFetch = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>((resolve) => {
      completeRequest = resolve;
    }));
    vi.stubGlobal("fetch", mockFetch);
    render(<ElasticityForm />);

    fireEvent.click(screen.getByRole("button", { name: "Calculate elasticity" }));

    expect(screen.getByText("Calculating price elasticity…")).toBeTruthy();
    expect(mockFetch).toHaveBeenCalledWith("/api/elasticity", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        observations: [
          { price: 100, quantity: 100 },
          { price: 110, quantity: 80 },
        ],
      }),
    }));

    completeRequest?.({
      ok: true,
      status: 200,
      json: async () => ({ elasticity: "-2.3333333333333333333333333333333333333333" }),
    } as Response);

    expect(await screen.findByText("-2.3333")).toBeTruthy();
    expect(screen.queryByText("Calculating price elasticity…")).toBeNull();
  });

  it("shows API errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: false,
      status: 400,
      json: async () => ({ error: { code: "INVALID_FINANCIAL_INPUT", message: "Distinct endpoint prices are required" } }),
    } as Response)));
    render(<ElasticityForm />);

    fireEvent.click(screen.getByRole("button", { name: "Calculate elasticity" }));

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Distinct endpoint prices are required");
  });

  it("blocks invalid observations before sending the request", () => {
    const mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
    render(<ElasticityForm />);

    fireEvent.change(screen.getByLabelText("New price"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate elasticity" }));

    expect(screen.getByText("Too small: expected number to be >0")).toBeTruthy();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
