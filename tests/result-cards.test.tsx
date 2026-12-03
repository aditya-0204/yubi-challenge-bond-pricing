// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CashFlowTable } from "../src/client/CashFlowTable.js";
import { PriceCard } from "../src/client/PriceCard.js";
import { RiskCard } from "../src/client/RiskCard.js";

afterEach(cleanup);

describe("pricing result components", () => {
  it("renders price and risk values from props", () => {
    render(
      <>
        <PriceCard currency="USD" cleanPrice="98.16" dirtyPrice="99.00" accruedInterest="0.84" yieldRate="0.06" />
        <RiskCard macaulayDuration="1.92" modifiedDuration="1.81" convexity="5.27" />
      </>,
    );

    expect(screen.getByText("USD 98.16")).toBeTruthy();
    expect(screen.getByText("USD 99.00")).toBeTruthy();
    expect(screen.getByText("6.00%")).toBeTruthy();
    expect(screen.getByText("1.92 years")).toBeTruthy();
    expect(screen.getByText("1.81 years")).toBeTruthy();
    expect(screen.getByText("5.27")).toBeTruthy();
  });

  it("renders cash flow rows and currency", () => {
    render(
      <CashFlowTable
        currency="USD"
        cashFlows={[
          { date: "2027-01-01", coupon: "5.00", principal: "0.00", total: "5.00" },
          { date: "2028-01-01", coupon: "5.00", principal: "100.00", total: "105.00" },
        ]}
      />,
    );

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByText("2028-01-01")).toBeTruthy();
    expect(screen.getByText("Amounts in USD")).toBeTruthy();
  });

  it("shows empty states when result data is unavailable", () => {
    render(
      <>
        <PriceCard currency="USD" cleanPrice={null} dirtyPrice={null} accruedInterest={null} yieldRate={null} />
        <RiskCard macaulayDuration={null} modifiedDuration={null} convexity={null} />
        <CashFlowTable currency="USD" cashFlows={[]} />
      </>,
    );

    expect(screen.getByText("Price details will appear here when available.")).toBeTruthy();
    expect(screen.getByText("Risk metrics will appear here when available.")).toBeTruthy();
    expect(screen.getByText("No projected cash flows to display.")).toBeTruthy();
  });
});
