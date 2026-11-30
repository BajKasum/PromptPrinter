import type { GuideSourceId } from "./guide-sources";

// Die eine Quelle der Prompting-Anleitung unter /prompt-engineering: Seitenleiste, Inhaltsverzeichnis der Startseite,
// Seitenfuss, Sitemap, llms.txt und die Vorschaukarten lesen diese Liste. Die Abschnitte stehen hier und nirgends sonst:
// jede Seite holt sie über guideSection(), das Inhaltsverzeichnis kann also nicht von den Seiten abweichen
// (guide-pages.test.ts prüft es an der gerenderten Seite).

export const GUIDE_PATH = "/prompt-engineering";

export type GuideSection = { id: string; title: string };

export type GuideChapter = {
  slug: string;
  title: string;
  /** Ein Satz bis zwei: Kapitelliste und Meta-Beschreibung. */
  summary: string;
  /** ISO-Datum der letzten inhaltlichen Änderung, wie `updated` in docs-nav.ts. */
  updated: string;
  sections: GuideSection[];
  /** Die offiziellen Quellen unter dem Kapitel; jede Fundstelle im Text (Cite) steht auch hier. */
  sources: GuideSourceId[];
  /** Noch nicht geschrieben: ohne Link, nicht in Sitemap und llms.txt. */
  draft?: boolean;
};

export type GuidePart = { title: string; chapters: GuideChapter[] };

/** Die Startseite der Anleitung (das ganze Inhaltsverzeichnis). */
export const GUIDE_INDEX = {
  title: "Prompt engineering guide",
  summary:
    "Learn to write good prompts yourself: how models read, the parts of a prompt, the techniques that matter, common mistakes and exercises.",
  published: "2026-11-30",
  updated: "2026-11-30",
} as const;

const TODAY = "2026-11-30";

export const GUIDE_PARTS: GuidePart[] = [
  {
    title: "Foundations",
    chapters: [
      {
        slug: "how-models-read",
        title: "How a model reads your prompt",
        summary:
          "A model only knows what you write. How it fills gaps, why it takes you literally and why capital letters rarely help.",
        updated: TODAY,
        sections: [
          { id: "only-the-page", title: "It only knows what's on the page" },
          { id: "gaps", title: "It fills gaps with the likely answer" },
          { id: "literal", title: "It takes you literally" },
          { id: "reasons", title: "Say what to do, and why" },
          { id: "emphasis", title: "Shouting backfires" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "anatomy",
        title: "Anatomy of a prompt",
        summary:
          "The parts of a prompt that carry the weight: task, context, limits, output format and sometimes a role, put together step by step.",
        updated: TODAY,
        sections: [
          { id: "task", title: "The task and the goal" },
          { id: "context", title: "Context and reader" },
          { id: "limits", title: "Limits" },
          { id: "format", title: "Output format" },
          { id: "role", title: "A role, when it helps" },
          { id: "assemble", title: "Put it together" },
        ],
        sources: [],
        draft: true,
      },
    ],
  },
  {
    title: "Techniques",
    chapters: [
      {
        slug: "examples",
        title: "Teaching with examples",
        summary:
          "Show instead of describing: when examples help, how to build a set that doesn't mislead, and when to try without.",
        updated: TODAY,
        sections: [
          { id: "when", title: "When examples help" },
          { id: "good-set", title: "A good set of examples" },
          { id: "traps", title: "The traps" },
          { id: "zero-shot", title: "With or without examples?" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "thinking",
        title: "Letting the model think",
        summary:
          "When step-by-step reasoning helps, why newer models need less of it and how to make a model check its own work.",
        updated: TODAY,
        sections: [
          { id: "why", title: "Why reasoning helps" },
          { id: "thinking-models", title: "Models that think on their own" },
          { id: "self-check", title: "Ask it to check its work" },
          { id: "show-steps", title: "When you want to see the steps" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "breaking-it-down",
        title: "Breaking a task into steps",
        summary:
          "One prompt, one job: how to split big tasks, chain the results, let a model revise its own draft and combine parts.",
        updated: TODAY,
        sections: [
          { id: "one-job", title: "One prompt, one job" },
          { id: "chain", title: "Chain the steps" },
          { id: "revise", title: "Draft, review, revise" },
          { id: "combine", title: "Split and combine" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "long-inputs",
        title: "Long inputs and structure",
        summary:
          "Headings and tags that keep a long prompt readable, where to put long documents and how to ask for the shape you want back.",
        updated: TODAY,
        sections: [
          { id: "mark-parts", title: "Mark the parts" },
          { id: "order", title: "Documents first, question last" },
          { id: "quote-first", title: "Quote before you answer" },
          { id: "shape", title: "Ask for the shape you want" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "meta-prompting",
        title: "Meta-prompting",
        summary:
          "Ask a model to write, critique or repair a prompt, without handing over your judgement: the pyramid, two templates and a check.",
        updated: TODAY,
        sections: [
          { id: "what", title: "What it is" },
          { id: "pyramid", title: "The pyramid" },
          { id: "draft", title: "Let a model write the first draft" },
          { id: "repair", title: "Repair a prompt that failed" },
          { id: "check", title: "Check what comes back" },
          { id: "practice", title: "Try it" },
        ],
        sources: ["anthropic-overview", "anthropic-success", "anthropic-best", "openai-gpt5", "openai-optimizer"],
      },
    ],
  },
  {
    title: "Practice",
    chapters: [
      {
        slug: "common-mistakes",
        title: "Common mistakes",
        summary:
          "Vague goals, missing context, instructions that fight each other and other habits that quietly ruin a prompt, each with a fix.",
        updated: TODAY,
        sections: [
          { id: "vague", title: "Vague goals" },
          { id: "missing", title: "Missing context" },
          { id: "conflicts", title: "Instructions that fight each other" },
          { id: "negatives", title: "A wall of don'ts" },
          { id: "everything", title: "Everything at once" },
          { id: "invented", title: "Room to invent" },
          { id: "private", title: "Pasting private data" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "testing",
        title: "Testing and improving",
        summary:
          "Decide what good means, keep a few test cases, change one thing at a time and keep the versions that win.",
        updated: TODAY,
        sections: [
          { id: "criteria", title: "Decide what good means" },
          { id: "cases", title: "A handful of test cases" },
          { id: "one-change", title: "Change one thing at a time" },
          { id: "versions", title: "Keep your versions" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "exercises",
        title: "Prompting exercises",
        summary:
          "Six short exercises, from making a request specific to repairing a prompt that fails, each with what to look for.",
        updated: TODAY,
        sections: [
          { id: "specific", title: "Make it specific" },
          { id: "add-context", title: "Add the missing context" },
          { id: "show", title: "Show, don't describe" },
          { id: "split", title: "Split a big task" },
          { id: "fix", title: "Repair a failing prompt" },
          { id: "your-task", title: "Your own task" },
        ],
        sources: [],
        draft: true,
      },
      {
        slug: "templates",
        title: "Prompt templates and checklist",
        summary:
          "A general skeleton, templates for writing, analysis, code review, learning and images, and a checklist to run before you send.",
        updated: TODAY,
        sections: [
          { id: "skeleton", title: "A general skeleton" },
          { id: "writing", title: "Writing" },
          { id: "analysis", title: "Analysing a document" },
          { id: "code-review", title: "Reviewing code" },
          { id: "learning", title: "Learning something" },
          { id: "images", title: "Making an image" },
          { id: "checklist", title: "The checklist" },
        ],
        sources: [],
        draft: true,
      },
    ],
  },
];

/** Alle Kapitel in Lesereihenfolge. */
export const GUIDE_CHAPTERS: GuideChapter[] = GUIDE_PARTS.flatMap((part) => part.chapters);

/** Nur die geschriebenen Kapitel: sie haben eine Seite. */
export const GUIDE_PUBLISHED_CHAPTERS: GuideChapter[] = GUIDE_CHAPTERS.filter((chapter) => !chapter.draft);

export function guideHref(slug: string): string {
  return `${GUIDE_PATH}/${slug}`;
}

export function guideChapterBySlug(slug: string): GuideChapter | undefined {
  return GUIDE_PUBLISHED_CHAPTERS.find((chapter) => chapter.slug === slug);
}

/** Wie guideChapterBySlug, aber für die Seite selbst: ein Tippfehler im Slug bricht den Build statt die Seite. */
export function guideChapter(slug: string): GuideChapter {
  const chapter = guideChapterBySlug(slug);
  if (!chapter) throw new Error(`Unbekanntes Kapitel der Anleitung: ${slug}`);
  return chapter;
}

export function guideSection(chapter: GuideChapter, id: string): GuideSection {
  const section = chapter.sections.find((candidate) => candidate.id === id);
  if (!section) throw new Error(`Kapitel ${chapter.slug} hat keinen Abschnitt ${id}`);
  return section;
}

/** "Techniques · Chapter 7 of 11": Teil und Position in der Lesereihenfolge. */
export function guideEyebrow(slug: string): string {
  const part = GUIDE_PARTS.find((candidate) => candidate.chapters.some((chapter) => chapter.slug === slug));
  const position = GUIDE_CHAPTERS.findIndex((chapter) => chapter.slug === slug) + 1;
  return `${part?.title ?? "Guide"} · Chapter ${position} of ${GUIDE_CHAPTERS.length}`;
}

/** Das geschriebene Kapitel davor und danach; an den Enden null. */
export function guideNeighbours(slug: string): { prev: GuideChapter | null; next: GuideChapter | null } {
  const index = GUIDE_PUBLISHED_CHAPTERS.findIndex((chapter) => chapter.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: GUIDE_PUBLISHED_CHAPTERS[index - 1] ?? null,
    next: GUIDE_PUBLISHED_CHAPTERS[index + 1] ?? null,
  };
}
