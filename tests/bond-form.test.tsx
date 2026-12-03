// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BondForm } from "../src/client/BondForm.js";

afterEach(cleanup);

describe("BondForm", () => {
  it("submits parsed terms through the callback", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "Use bond terms" }));

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledWith({
      faceValue: 1000,
      couponRate: 0.05,
      paymentFrequencyPerYear: 2,
      settlementDate: "2026-01-01",
      maturityDate: "2031-01-01",
      dayCountConvention: "ACT/ACT ICMA",
      currency: "INR",
    });
  });

  it("shows schema validation errors and does not submit invalid terms", () => {
    const onSubmit = vi.fn();
    render(<BondForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("Face value"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Maturity date"), { target: { value: "2025-12-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Use bond terms" }));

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
    fireEvent.click(screen.getByRole("button", { name: "Use bond terms" }));

    expect(screen.getByText("Expected a real calendar date in YYYY-MM-DD format")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
