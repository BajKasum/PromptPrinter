import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GUIDE_PUBLISHED_CHAPTERS, guideHref } from "@/features/marketing/lib/guide-nav";
import { GUIDE_SOURCES } from "@/features/marketing/lib/guide-sources";
import { I18nProvider } from "@/shared/i18n/provider";
import { en } from "@/shared/i18n/messages/en";
import IndexPage from "./page";
import MetaPrompting from "./meta-prompting/page";

// Rendert jede Seite der Anleitung so, wie der Server sie ausliefert, und hält fest: das Inhaltsverzeichnis stimmt mit
// den Überschriften überein, jede Fundstelle steht auch in der Quellenliste des Kapitels, und die Startseite führt zu
// jedem geschriebenen Kapitel.
const render = (Page: ComponentType) =>
  renderToStaticMarkup(
    <I18nProvider locale="en" messages={en}>
      <Page />
    </I18nProvider>
  );

// Jede Seite steht hier mit Namen: die Schichtgrenzen prüfen nur ausgeschriebene Pfade.
const PAGES: Record<string, ComponentType> = {
  "meta-prompting": MetaPrompting,
};

const pages = GUIDE_PUBLISHED_CHAPTERS.map((chapter) => ({
  chapter,
  html: PAGES[chapter.slug] ? render(PAGES[chapter.slug]) : "",
}));

describe("Seiten der Prompting-Anleitung", () => {
  it("prüft jedes geschriebene Kapitel", () => {
    expect(Object.keys(PAGES).sort()).toEqual(GUIDE_PUBLISHED_CHAPTERS.map((chapter) => chapter.slug).sort());
  });

  it.each(pages)("$chapter.slug: Überschriften wie im Inhaltsverzeichnis, in derselben Reihenfolge", ({ chapter, html }) => {
    const headings = [...html.matchAll(/<h2 id="([\w-]+)"/g)].map((match) => match[1]);
    expect(headings).toEqual([...chapter.sections.map((section) => section.id), "sources"]);
  });

  it.each(pages)("$chapter.slug: zitiert nur Quellen, die unter dem Kapitel stehen", ({ chapter, html }) => {
    const listed = new Set<string>(chapter.sources.map((id) => GUIDE_SOURCES[id].url));
    const external = [...html.matchAll(/href="(https:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    const cited = external.filter((url) => Object.values(GUIDE_SOURCES).some((source) => source.url === url));

    expect(cited.length).toBeGreaterThan(0);
    expect(cited.filter((url) => !listed.has(url))).toEqual([]);
    // Keine externe Adresse ausserhalb der Quellen (und des Repos in der Autorenzeile gibt es keinen).
    expect(external.filter((url) => !listed.has(url))).toEqual([]);
  });

  it.each(pages)("$chapter.slug: hat genau eine h1 mit seinem Titel", ({ chapter, html }) => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`>${chapter.title}</h1>`);
  });

  it("die Startseite führt zu jedem geschriebenen Kapitel und seinen Abschnitten", () => {
    const html = render(IndexPage);
    for (const chapter of GUIDE_PUBLISHED_CHAPTERS) {
      expect(html).toContain(`href="${guideHref(chapter.slug)}"`);
      for (const section of chapter.sections) expect(html).toContain(`href="${guideHref(chapter.slug)}#${section.id}"`);
    }
  });
});
