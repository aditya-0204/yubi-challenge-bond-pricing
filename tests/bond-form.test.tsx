// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BondForm } from "../src/client/BondForm.js";

afterEach(cleanup);

describe("BondForm", () => {
  it("submits a schema-validated price request through the callback", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledWith({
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
  });

  it("submits the shared market-data request when yield-curve pricing is selected", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByLabelText("Yield curve + spread"));
    fireEvent.change(screen.getByLabelText("Credit spread"), { target: { value: "0.01" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(onSubmit).toHaveBeenCalledWith({
      terms: {
        faceValue: 1000,
        couponRate: 0.05,
        paymentFrequencyPerYear: 2,
        settlementDate: "2026-01-01",
        maturityDate: "2031-01-01",
        dayCountConvention: "ACT/ACT ICMA",
        currency: "INR",
      },
      marketData: {
        asOfDate: "2026-01-01",
        currency: "INR",
        yieldCurve: [
          { tenorYears: 1, yieldRate: 0.05 },
          { tenorYears: 5, yieldRate: 0.06 },
        ],
        creditSpread: 0.01,
      },
    });
  });

  it("shows schema validation errors and does not submit invalid terms", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("Face value"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Maturity date"), { target: { value: "2025-12-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(
      expect.arrayContaining(["Too small: expected number to be >0", "Maturity date must be after settlement date"]),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Face value").getAttribute("aria-invalid")).toBe("true");
  });

  it("rejects impossible calendar dates from edited text inputs", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("Settlement date"), { target: { value: "2025-02-30" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate price" }));

    expect(screen.getByText("Expected a real calendar date in YYYY-MM-DD format")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
