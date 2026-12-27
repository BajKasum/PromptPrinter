import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DOCS_PATH } from "@/features/marketing/lib/docs-area";
import { GUIDE_PATH } from "@/features/marketing/lib/guide-nav";
import { MARKETING_NAV, Navbar } from "./navbar";

// "Docs" stands to the right of MCP, in the bar and in the sheet, and stays marked on every page of the docs area: help and prompting
// guide keep their own addresses.

const route = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

const NAVS = ["Main navigation", "Mobile navigation"] as const;
const docsLink = (nav: string) =>
  within(screen.getByRole("navigation", { name: nav, hidden: true })).getByRole("link", { name: "Docs", hidden: true });

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});

describe("Docs im Kopf", () => {
  it.each(NAVS)("%s: steht direkt nach MCP und führt auf /docs", (nav) => {
    route.path = "/";
    render(<Navbar />);
    const links = within(screen.getByRole("navigation", { name: nav, hidden: true }))
      .getAllByRole("link", { hidden: true })
      .map((link) => link.textContent);
    expect(links[links.indexOf("MCP") + 1]).toBe("Docs");
    expect(docsLink(nav)).toHaveAttribute("href", DOCS_PATH);
    expect(docsLink(nav)).not.toHaveAttribute("aria-current");
  });

  it.each([
    ["/docs", "page"],
    ["/docs/files", "true"],
    ["/prompt-engineering", "true"],
    ["/prompt-engineering/anatomy", "true"],
  ])("ist auf %s markiert", (path, current) => {
    route.path = path;
    render(<Navbar />);
    for (const nav of NAVS) {
      expect(docsLink(nav)).toHaveAttribute("aria-current", current);
      // No other item is marked at the same time.
      const marked = within(screen.getByRole("navigation", { name: nav, hidden: true }))
        .getAllByRole("link", { hidden: true })
        .filter((link) => link.hasAttribute("aria-current"));
      expect(marked).toHaveLength(1);
    }
  });

  it.each(["/docs-archive", "/mcp"])("ist auf %s nicht markiert", (path) => {
    route.path = path;
    render(<Navbar />);
    for (const nav of NAVS) expect(docsLink(nav)).not.toHaveAttribute("aria-current");
  });

  // The header spells the addresses out so that the guide's data don't travel into the bundle of every page.
  it("nennt die Adressen der beiden Bereiche", () => {
    expect(MARKETING_NAV.find((item) => item.label === "Docs")!.within).toEqual([DOCS_PATH, GUIDE_PATH]);
  });
});
