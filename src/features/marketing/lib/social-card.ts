import { comparisonBySlug } from "./comparisons";
import { taskGuideBySlug } from "./task-guides";
import { guideChapterBySlug } from "./guide-nav";
import { docBySlug } from "@/shared/lib/docs-nav";

// Die Vorschaukarte einer Hilfe-, Vergleichs- oder Aufgabenseite oder eines Kapitels der Prompting-Anleitung: dieselbe
// Karte wie die der Startseite, aber mit dem Titel der Seite. Diese Datei sagt, welche Karten es gibt und was darauf steht; gezeichnet wird sie in
// social-card-image.tsx, ausgeliefert von app/og/[kind]/[slug]/route.tsx.

export type SocialCardKind = "docs" | "compare" | "tasks" | "guide";

export type SocialCard = {
  /** Die kleine Zeile über dem Titel. */
  label: string;
  title: string;
};

/**
 * Die Adresse der Karte. Sie endet auf `.png` und das ist Absicht: der Matcher des Proxys (src/proxy.ts) lässt Pfade mit
 * Bild-Endung aus, so braucht die Karte weder Sitzung noch Eintrag in app-routes.ts, und Crawler bekommen sie
 * ohne Umweg.
 */
export function socialImageUrl(kind: SocialCardKind, slug: string): string {
  return `/og/${kind}/${slug}.png`;
}

/** Nimmt die Endung `.png` aus dem Pfadsegment, die socialImageUrl() angehängt hat. */
export function slugFromSegment(segment: string): string {
  return segment.replace(/\.png$/, "");
}

export function socialCardFor(kind: string, slug: string): SocialCard | null {
  if (kind === "docs") {
    const doc = docBySlug(slug);
    return doc ? { label: "Help", title: doc.title } : null;
  }
  if (kind === "compare") {
    const comparison = comparisonBySlug(slug);
    return comparison ? { label: "Comparison", title: comparison.question } : null;
  }
  if (kind === "tasks") {
    const guide = taskGuideBySlug(slug);
    return guide ? { label: "Task", title: guide.question } : null;
  }
  if (kind === "guide") {
    const chapter = guideChapterBySlug(slug);
    return chapter ? { label: "Prompting guide", title: chapter.title } : null;
  }
  return null;
}
