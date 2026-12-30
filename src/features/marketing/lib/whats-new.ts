// The public "What's new" list under /whats-new, in ONE place: the page, the sitemap and llms.txt read this array (the same
// pattern as task-guides.ts and comparisons.ts).
//
// Rules for the content:
// 1. Only what a user would notice or care about. No branch names, no test or CI changes, no dependency bumps, no
//    measurements, no security details, nothing about payments.
// 2. Every entry is true and checkable against docs/CHANGELOG-2026.md or the git history. Nothing planned, nothing promised.
// 3. English (British spelling), one or two sentences per entry, newest first. Adding an entry means adding one object at
//    the top of the list.

export type WhatsNewEntry = {
  /** ISO date of the change (YYYY-MM-DD), shown in British style, e.g. "30 November 2026". */
  date: string;
  /** Short title, as a heading on the page. */
  title: string;
  /** One or two sentences: what changed and why it matters to someone using PromptPrinter. */
  body: string;
  /** Optional link to the page the entry is about. */
  link?: { href: string; label: string };
};

export const WHATS_NEW_PATH = "/whats-new";

export const WHATS_NEW_ENTRIES: WhatsNewEntry[] = [
  {
    date: "2026-11-30",
    title: "A guide to writing good prompts",
    body: "The new guide explains, in eleven short chapters, what makes a prompt work and how to fix one that doesn't. Every claim names its source.",
    link: { href: "/prompt-engineering", label: "Read the guide" },
  },
  {
    date: "2026-11-29",
    title: "The terminal app is on npm",
    body: "You can now install PromptPrinter's terminal app with `npm install -g promptprinter` or try it with `npx promptprinter`. It is also listed in the official MCP Registry, so AI clients can use your saved prompts.",
    link: { href: "/terminal", label: "About the terminal app" },
  },
];

/** The newest entry's date, for the sitemap's `lastModified`. */
export const WHATS_NEW_UPDATED = WHATS_NEW_ENTRIES[0]?.date;
