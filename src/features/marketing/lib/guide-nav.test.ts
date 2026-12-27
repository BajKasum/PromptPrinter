import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  chaptersCiting,
  GUIDE_CHAPTERS,
  GUIDE_INDEX,
  GUIDE_PARTS,
  GUIDE_PATH,
  GUIDE_SOURCES_SLUG,
  guideChapter,
  guideEyebrow,
  guideHref,
  guideNeighbours,
  guidePublished,
  guideSection,
} from "./guide-nav";
import { GUIDE_SOURCES } from "./guide-sources";

const guideDir = join(process.cwd(), "src", "app", "(marketing)", "(docs)", GUIDE_PATH.slice(1));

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

  // "sources" is the heading of the source list under every chapter; a section with the same id would lose its jump.
  it("lässt keine Abschnitts-id mit der Quellenliste zusammenfallen", () => {
    const ids = GUIDE_CHAPTERS.flatMap((chapter) => chapter.sections.map((section) => section.id));
    expect(ids).not.toContain("sources");
  });

  it("hat für jedes Kapitel eine Seite und keine Seite ohne Kapitel", () => {
    const pages = readdirSync(guideDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(guideDir, entry.name, "page.tsx")))
      .map((entry) => entry.name);
    expect(pages.sort()).toEqual(GUIDE_CHAPTERS.map((chapter) => chapter.slug).sort());
  });

  it("nennt für jedes Kapitel Quellen, die es gibt, jede einmal", () => {
    for (const chapter of GUIDE_CHAPTERS) {
      expect(chapter.sources.length, chapter.slug).toBeGreaterThan(0);
      expect(new Set(chapter.sources).size, chapter.slug).toBe(chapter.sources.length);
      for (const id of chapter.sources) expect(GUIDE_SOURCES[id], `${chapter.slug}: ${id}`).toBeDefined();
    }
  });

  it("führt vom ersten zum letzten Kapitel", () => {
    const [first, second] = GUIDE_CHAPTERS;
    const last = GUIDE_CHAPTERS.at(-1)!;
    expect(guideNeighbours(first.slug)).toEqual({ prev: null, next: second });
    expect(guideNeighbours(last.slug).next).toBeNull();
    expect(guideNeighbours("gibt-es-nicht")).toEqual({ prev: null, next: null });
  });

  it("bricht bei einem unbekannten Kapitel oder Abschnitt ab, statt eine leere Seite zu zeigen", () => {
    const [chapter] = GUIDE_CHAPTERS;
    expect(() => guideChapter("gibt-es-nicht")).toThrow(/Unbekanntes Kapitel/);
    expect(() => guideSection(chapter, "gibt-es-nicht")).toThrow(/keinen Abschnitt/);
    expect(guideSection(chapter, chapter.sections[0].id)).toBe(chapter.sections[0]);
  });

  it("schliesst die Gruppe Practice mit den Quellen ab, als zwölftes Kapitel", () => {
    const practice = GUIDE_PARTS.at(-1)!;
    expect(practice.title).toBe("Practice");
    expect(practice.chapters.at(-1)!.slug).toBe(GUIDE_SOURCES_SLUG);
    expect(guideEyebrow(GUIDE_SOURCES_SLUG)).toBe("Practice · Chapter 12 of 12");
    expect([...guideChapter(GUIDE_SOURCES_SLUG).sources].sort()).toEqual(Object.keys(GUIDE_SOURCES).sort());
  });

  it("nennt zu einer Quelle die Kapitel, die sie zitieren, nie die Quellenliste selbst", () => {
    expect(chaptersCiting("anthropic-overview").map((chapter) => chapter.slug)).toEqual(["meta-prompting"]);
    for (const id of Object.keys(GUIDE_SOURCES) as (keyof typeof GUIDE_SOURCES)[]) {
      expect(chaptersCiting(id).length, id).toBeGreaterThan(0);
      expect(chaptersCiting(id).map((chapter) => chapter.slug), id).not.toContain(GUIDE_SOURCES_SLUG);
    }
  });

  it("datiert kein Kapitel vor seine Veröffentlichung", () => {
    for (const chapter of GUIDE_CHAPTERS) expect(chapter.updated >= guidePublished(chapter), chapter.slug).toBe(true);
  });

  it("gibt einem später erschienenen Kapitel sein eigenes Datum, den anderen das der Anleitung", () => {
    expect(guidePublished(guideChapter(GUIDE_SOURCES_SLUG))).toBe("2026-12-27");
    expect(guidePublished(guideChapter("anatomy"))).toBe(GUIDE_INDEX.published);
  });

  it("zählt die Kapitel über alle Teile", () => {
    const [first] = GUIDE_CHAPTERS;
    expect(guideEyebrow(first.slug)).toBe(`Foundations · Chapter 1 of ${GUIDE_CHAPTERS.length}`);
    expect(guideHref(first.slug)).toBe(`${GUIDE_PATH}/${first.slug}`);
  });
});
