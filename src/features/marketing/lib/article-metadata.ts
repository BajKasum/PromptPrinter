import type { Metadata } from "next";
import { docHref, docPublished, type DocArticle } from "@/shared/lib/docs-nav";
import { pageMetadata } from "@/shared/lib/page-metadata";
import { siteUrl } from "@/shared/lib/site-url";
import { AUTHOR_PATH } from "./entity-ids";
import { COMPARISONS_UPDATED, comparisonHref, type Comparison } from "./comparisons";
import { socialImageUrl } from "./social-card";
import { TASK_GUIDES_UPDATED, taskGuideHref, type TaskGuide } from "./task-guides";
import { GUIDE_INDEX, GUIDE_PATH, guideHref, type GuideChapter } from "./guide-nav";

// Die Metadaten der Seiten mit Autorenzeile (Hilfe-Artikel, Vergleiche, Aufgabenseiten, Kapitel der Prompting-Anleitung):
// eigene Vorschaukarte mit dem Titel der Seite und `og:type` "article" mit denselben Daten, die die Autorenzeile und das
// JSON-LD (article-schema.ts) nennen.

/** Metadaten eines Hilfe-Artikels; `docs-nav.ts` ist die Quelle von Titel, Zusammenfassung und Datum. */
export function docMetadata(doc: DocArticle): Metadata {
  return pageMetadata({
    title: doc.title,
    description: doc.summary,
    path: docHref(doc.slug),
    image: { url: socialImageUrl("docs", doc.slug), alt: `${doc.title}, PromptPrinter help` },
    article: {
      publishedTime: docPublished(doc),
      modifiedTime: doc.updated,
      authors: [siteUrl(AUTHOR_PATH)],
    },
  });
}

/** Metadaten eines Vergleichs. Jede Frage nennt PromptPrinter schon selbst, der Titel steht allein. */
export function comparisonMetadata(comparison: Comparison): Metadata {
  return pageMetadata({
    title: comparison.question,
    description: comparison.summary,
    path: comparisonHref(comparison.slug),
    titleStandsAlone: true,
    image: { url: socialImageUrl("compare", comparison.slug), alt: `${comparison.question}, a PromptPrinter comparison` },
    article: {
      publishedTime: comparison.published,
      modifiedTime: COMPARISONS_UPDATED,
      authors: [siteUrl(AUTHOR_PATH)],
    },
  });
}

/** Metadaten eines Kapitels der Prompting-Anleitung; `guide-nav.ts` ist die Quelle von Titel, Zusammenfassung und Datum. */
export function guideMetadata(chapter: GuideChapter): Metadata {
  return pageMetadata({
    title: chapter.title,
    description: chapter.summary,
    path: guideHref(chapter.slug),
    image: { url: socialImageUrl("guide", chapter.slug), alt: `${chapter.title}, PromptPrinter prompting guide` },
    article: {
      publishedTime: GUIDE_INDEX.published,
      modifiedTime: chapter.updated,
      authors: [siteUrl(AUTHOR_PATH)],
    },
  });
}

/** Metadaten der Startseite der Prompting-Anleitung. */
export function guideIndexMetadata(): Metadata {
  return pageMetadata({ title: GUIDE_INDEX.title, description: GUIDE_INDEX.summary, path: GUIDE_PATH });
}

/** Metadaten einer Aufgabenseite. Die Frage steht allein im Titel, sie nennt die Marke nicht und braucht ihren Platz. */
export function taskGuideMetadata(guide: TaskGuide): Metadata {
  return pageMetadata({
    title: guide.question,
    description: guide.summary,
    path: taskGuideHref(guide.slug),
    titleStandsAlone: true,
    image: { url: socialImageUrl("tasks", guide.slug), alt: `${guide.question}, a PromptPrinter task guide` },
    article: {
      publishedTime: guide.published,
      modifiedTime: TASK_GUIDES_UPDATED,
      authors: [siteUrl(AUTHOR_PATH)],
    },
  });
}
