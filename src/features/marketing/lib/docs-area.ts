import { docBySlug, docHref } from "@/shared/lib/docs-nav";
import { GUIDE_PATH, guideChapterBySlug, guideHref } from "./guide-nav";

// "Docs" in the header: the prompting guide (guide-nav.ts) and the help for PromptPrinter (docs-nav.ts) under one navigation. The two
// keep their own addresses; this file says which page of which part is open and what the parts are called.

export const DOCS_PATH = "/docs";

export const DOCS_PARTS = {
  guide: "Prompting guide",
  help: "Using PromptPrinter",
} as const;

export type DocsPartId = keyof typeof DOCS_PARTS;

/** The open page: no part on the overview, a part without a slug on the guide's start page. */
export type DocsPlace = { part: DocsPartId | null; slug?: string };

/** From the address segments below the docs layout: ["docs", "files"] or ["prompt-engineering"]. */
export function docsPlace(segments: readonly string[]): DocsPlace {
  const [root, slug] = segments;
  if (`/${root}` === GUIDE_PATH) return { part: "guide", slug };
  return slug ? { part: "help", slug } : { part: null };
}

/** What the "Contents" bar on a phone calls the open page. */
export function docsPlaceTitle({ part, slug }: DocsPlace): string {
  if (part === null) return "Overview";
  const entry = slug && (part === "guide" ? guideChapterBySlug(slug) : docBySlug(slug));
  return entry ? entry.title : "Start here";
}

/** The address of the open page, also the key under which the bar on a phone starts closed again. */
export function docsPlaceHref({ part, slug }: DocsPlace): string {
  if (part === null) return DOCS_PATH;
  if (!slug) return GUIDE_PATH;
  return part === "guide" ? guideHref(slug) : docHref(slug);
}
