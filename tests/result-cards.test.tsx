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

    expect(screen.getByTitle("USD 98.16")).toBeTruthy();
    expect(screen.getByText("98.16")).toBeTruthy();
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
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByText("2028-01-01")).toBeTruthy();
    expect(screen.getByText("Amounts in USD")).toBeTruthy();
    expect(within(table).getByText("Totals")).toBeTruthy();
    expect(within(table).getByText("110.00")).toBeTruthy();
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
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.getByText("No projected cash flows to display.")).toBeTruthy();
  });

  it("sums cash-flow totals with decimal arithmetic", () => {
    render(
      <CashFlowTable
        currency="USD"
        cashFlows={[
          { date: "2027-01-01", coupon: "0.1", principal: "0.2", total: "0.3" },
          { date: "2028-01-01", coupon: "0.2", principal: "0.1", total: "0.3" },
        ]}
      />,
    );

    const table = screen.getByRole("table");
    const totalsRow = within(table).getByRole("row", { name: /Totals/ });
    expect(within(totalsRow).getAllByText("0.30")).toHaveLength(2);
    expect(within(totalsRow).getByText("0.60")).toBeTruthy();
  });

  it("rounds long financial decimals for display instead of overflowing cards", () => {
    render(
      <>
        <PriceCard
          currency="INR"
          cleanPrice="5227.8305549939683162086803146710915272"
          dirtyPrice="5231.4595872520328323845387954203110908"
          accruedInterest="3.629032258064516175858480749219563559464"
          yieldRate="-0.88"
        />
        <RiskCard
          macaulayDuration="1.733266993541853014160736696870452736443"
          modifiedDuration="1.870432007419265842619500032594013744363"
          convexity="3.69882288117751929763699208572287660327"
        />
      </>,
    );

    expect(screen.getByText("5227.83")).toBeTruthy();
    expect(screen.getByText("INR 5231.46")).toBeTruthy();
    expect(screen.getByText("INR 3.63")).toBeTruthy();
    expect(screen.getByText("1.7333 years")).toBeTruthy();
    expect(screen.getByText("1.8704 years")).toBeTruthy();
    expect(screen.getByText("3.6988")).toBeTruthy();
    expect(screen.queryByText("5227.8305549939683162086803146710915272")).toBeNull();
  });
});
