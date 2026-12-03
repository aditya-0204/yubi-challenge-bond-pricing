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
    expect(screen.getByRole("link", { name: "Yubi Bond Pricing home" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pricing dashboard" })).toBeTruthy();
  });
});
