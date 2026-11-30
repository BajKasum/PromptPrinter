import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPARISONS } from "@/features/marketing/lib/comparisons";
import { TASK_GUIDES } from "@/features/marketing/lib/task-guides";
import nextConfig, { GERMAN_PATHS } from "../../next.config";

// Der dritte Vergleich hieß bis zum 11.10.2026 "direkt-im-bau-tool-prompten", danach "direkt-in-die-ki-tippen",
// seit die Website englisch ist "type-straight-into-the-ai". Jede dieser Adressen war öffentlich und in der Sitemap:
// ohne Umleitung wäre sie ein 404, und jeder Link darauf (Suchmaschinen, geteilte Links) liefe ins Leere.

const COMPARISON_PREFIX = "/compare/";
const TASK_PREFIX = "/tasks/";

async function redirects() {
  return (await nextConfig.redirects?.()) ?? [];
}

/** Der Ordner unter src/app, der eine Adresse bedient (ohne die Gruppen in Klammern, die Next nicht zeigt). */
const PAGE_DIRS: Record<string, string> = {
  "/shared/:token": "(marketing)/shared/[token]",
  "/contact": "(marketing)/contact",
  "/about": "(marketing)/about",
  "/compare": "(marketing)/compare",
  "/tasks": "(marketing)/tasks",
  "/terms": "(marketing)/(legal)/terms",
  "/privacy": "(marketing)/(legal)/privacy",
  "/legal-notice": "(marketing)/(legal)/legal-notice",
  "/acceptable-use": "(marketing)/(legal)/acceptable-use",
  "/login/second-factor": "(auth)/login/second-factor",
};

const pageExists = (dir: string) => existsSync(join(process.cwd(), "src", "app", dir, "page.tsx"));

describe("Umleitungen in next.config.ts", () => {
  it("führt die alten Vergleichsadressen dauerhaft auf den umbenannten Vergleich", async () => {
    for (const old of ["/vergleich/direkt-im-bau-tool-prompten", "/vergleich/direkt-in-die-ki-tippen"]) {
      const entry = (await redirects()).find((redirect) => redirect.source === old);
      expect(entry, old).toMatchObject({
        destination: `${COMPARISON_PREFIX}type-straight-into-the-ai`,
        permanent: true,
      });
    }
  });

  it("jede Umleitung auf einen Vergleich zeigt auf einen, den es gibt", async () => {
    const slugs = COMPARISONS.map((comparison) => comparison.slug);
    const toComparisons = (await redirects()).filter((redirect) =>
      redirect.destination.startsWith(COMPARISON_PREFIX)
    );

    expect(toComparisons.length).toBeGreaterThan(0);
    for (const redirect of toComparisons) {
      expect(slugs, redirect.destination).toContain(redirect.destination.slice(COMPARISON_PREFIX.length));
    }
  });

  it("keine Umleitung beginnt bei einem Vergleich, der noch existiert (sonst wäre er nicht mehr erreichbar)", async () => {
    const slugs = new Set(COMPARISONS.map((comparison) => comparison.slug));

    for (const redirect of await redirects()) {
      if (!redirect.source.startsWith(COMPARISON_PREFIX)) continue;
      expect(slugs.has(redirect.source.slice(COMPARISON_PREFIX.length)), redirect.source).toBe(false);
    }
  });
});

// Die Website ist englisch. Die deutschen Adressen standen in Suchtreffern, Mails, geteilten Links und Lesezeichen:
// jede leitet dauerhaft auf eine englische Seite, die es gibt, und keine steht noch als Ordner (sie wäre sonst hinter
// der Umleitung unerreichbar und doppelt).
describe("Umleitungen der deutschen Adressen", () => {
  it("leitet jede deutsche Adresse dauerhaft weiter", async () => {
    const all = await redirects();
    expect(GERMAN_PATHS.length).toBeGreaterThan(20);
    for (const [source, destination] of GERMAN_PATHS) {
      const entry = all.find((redirect) => redirect.source === source);
      expect(entry, source).toMatchObject({ destination, permanent: true });
    }
  });

  it("zeigt nur auf Seiten, die es gibt", () => {
    const comparisons = new Set(COMPARISONS.map((comparison) => comparison.slug));
    const tasks = new Set(TASK_GUIDES.map((guide) => guide.slug));
    for (const [, destination] of GERMAN_PATHS) {
      if (destination.startsWith(COMPARISON_PREFIX)) {
        expect(comparisons.has(destination.slice(COMPARISON_PREFIX.length)), destination).toBe(true);
      } else if (destination.startsWith(TASK_PREFIX)) {
        expect(tasks.has(destination.slice(TASK_PREFIX.length)), destination).toBe(true);
      } else if (destination.startsWith("/docs/")) {
        expect(pageExists(`(marketing)${destination}`), destination).toBe(true);
      } else {
        expect(PAGE_DIRS[destination], destination).toBeDefined();
        expect(pageExists(PAGE_DIRS[destination]), destination).toBe(true);
      }
    }
  });

  it("lässt keine deutsche Adresse als Ordner stehen", () => {
    for (const [source] of GERMAN_PATHS) {
      const segments = source.replace(":token", "[token]");
      for (const group of ["(marketing)", "(marketing)/(legal)", "(auth)", "(app)"]) {
        expect(existsSync(join(process.cwd(), "src", "app", group, segments)), `${group}${segments}`).toBe(false);
      }
    }
  });

  it("führt die Startseiten-Anker auf englische Namen", async () => {
    const entry = (await redirects()).find((redirect) => redirect.source === "/features");
    expect(entry).toMatchObject({ destination: "/#features", permanent: true });
  });
});

// PromptPrinter kostet nichts: Preisseite, Pro-Seite, Rückerstattung und die Abrechnung der App gibt es nicht mehr.
// Ihre Adressen waren öffentlich oder in Mails und Lesezeichen; ohne Umleitung wären sie ein 404.
describe("Umleitungen der Seiten ohne Bezahlung", () => {
  it.each([
    ["/pricing", "/open-source"],
    ["/pro-bald", "/open-source"],
    ["/rueckerstattung", "/terms"],
    ["/billing", "/usage"],
    ["/billing/:path*", "/usage"],
    ["/plans", "/usage"],
    ["/plans/:path*", "/usage"],
  ])("leitet %s dauerhaft auf %s", async (source, destination) => {
    const entry = (await redirects()).find((redirect) => redirect.source === source);
    expect(entry, source).toMatchObject({ destination, permanent: true });
  });

  it("zeigt auf Seiten, die es gibt", () => {
    for (const page of ["(marketing)/open-source", "(marketing)/(legal)/terms", "(app)/usage"]) {
      expect(existsSync(join(process.cwd(), "src", "app", page, "page.tsx")), page).toBe(true);
    }
  });

  it("lässt keine umgeleitete Seite als Ordner stehen (sie wäre nicht mehr erreichbar)", () => {
    for (const page of ["(marketing)/pricing", "(marketing)/pro-bald", "(marketing)/(legal)/rueckerstattung", "(app)/billing", "(app)/plans"]) {
      expect(existsSync(join(process.cwd(), "src", "app", page)), page).toBe(false);
    }
  });
});
