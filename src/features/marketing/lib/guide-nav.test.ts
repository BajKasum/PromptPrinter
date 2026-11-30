import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUIDE_CHAPTERS,
  GUIDE_PATH,
  GUIDE_PUBLISHED_CHAPTERS,
  guideChapter,
  guideEyebrow,
  guideHref,
  guideNeighbours,
  guideSection,
} from "./guide-nav";
import { GUIDE_SOURCES } from "./guide-sources";

const pageOf = (slug: string) => join(process.cwd(), "src", "app", "(marketing)", GUIDE_PATH.slice(1), slug, "page.tsx");

describe("Inhaltsverzeichnis der Prompting-Anleitung", () => {
  it("vergibt jeden Slug und je Kapitel jede Abschnitts-id nur einmal", () => {
    const slugs = GUIDE_CHAPTERS.map((chapter) => chapter.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const chapter of GUIDE_CHAPTERS) {
      const ids = chapter.sections.map((section) => section.id);
      expect(new Set(ids).size, chapter.slug).toBe(ids.length);
      expect(ids.length, chapter.slug).toBeGreaterThan(1);
    }
  });

  // "sources" ist die Überschrift der Quellenliste unter jedem Kapitel; ein Abschnitt mit derselben id verlöre den Sprung.
  it("lässt keine Abschnitts-id mit der Quellenliste zusammenfallen", () => {
    const ids = GUIDE_CHAPTERS.flatMap((chapter) => chapter.sections.map((section) => section.id));
    expect(ids).not.toContain("sources");
  });

  it("hat für jedes geschriebene Kapitel eine Seite und für kein anderes", () => {
    for (const chapter of GUIDE_CHAPTERS) {
      expect(existsSync(pageOf(chapter.slug)), chapter.slug).toBe(!chapter.draft);
    }
  });

  it("nennt für jedes geschriebene Kapitel Quellen, die es gibt", () => {
    for (const chapter of GUIDE_PUBLISHED_CHAPTERS) {
      expect(chapter.sources.length, chapter.slug).toBeGreaterThan(0);
      for (const id of chapter.sources) expect(GUIDE_SOURCES[id], `${chapter.slug}: ${id}`).toBeDefined();
    }
  });

  it("führt vom ersten zum letzten geschriebenen Kapitel", () => {
    const [first] = GUIDE_PUBLISHED_CHAPTERS;
    const last = GUIDE_PUBLISHED_CHAPTERS.at(-1)!;
    expect(guideNeighbours(first.slug).prev).toBeNull();
    expect(guideNeighbours(last.slug).next).toBeNull();
    expect(guideNeighbours("gibt-es-nicht")).toEqual({ prev: null, next: null });
  });

  it("bricht bei einem unbekannten Kapitel oder Abschnitt ab, statt eine leere Seite zu zeigen", () => {
    const chapter = GUIDE_PUBLISHED_CHAPTERS[0];
    expect(() => guideChapter("gibt-es-nicht")).toThrow(/Unbekanntes Kapitel/);
    expect(() => guideSection(chapter, "gibt-es-nicht")).toThrow(/keinen Abschnitt/);
    expect(guideSection(chapter, chapter.sections[0].id)).toBe(chapter.sections[0]);
  });

  it("zählt die Kapitel über alle Teile", () => {
    const [first] = GUIDE_CHAPTERS;
    expect(guideEyebrow(first.slug)).toBe(`Foundations · Chapter 1 of ${GUIDE_CHAPTERS.length}`);
    expect(guideHref(first.slug)).toBe(`${GUIDE_PATH}/${first.slug}`);
  });
});
