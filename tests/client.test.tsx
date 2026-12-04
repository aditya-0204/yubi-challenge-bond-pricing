// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageLayout } from "../src/client/PageLayout.js";

describe("PageLayout", () => {
  it("renders the responsive header, navigation, and page content", () => {
    render(
      <PageLayout>
        <h1>Pricing dashboard</h1>
      </PageLayout>,
    );

    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByText("Yubi Bond Pricing")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Inputs" }).getAttribute("href")).toBe("#pricing");
    expect(screen.getByRole("link", { name: "Results" }).getAttribute("href")).toBe("#results");
    expect(screen.getByRole("link", { name: "Elasticity" }).getAttribute("href")).toBe("#elasticity");
    expect(screen.getByRole("heading", { name: "Pricing dashboard" })).toBeTruthy();
  });
});
