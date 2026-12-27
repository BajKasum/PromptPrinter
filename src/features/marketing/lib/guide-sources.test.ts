import { describe, expect, it } from "vitest";
import { latestCalendarDate } from "@tests/support/article-date";
import { GUIDE_SOURCES, GUIDE_SOURCES_CHECKED } from "./guide-sources";

// The guide rests on the providers' own guides, not on blogs or third-party summaries.
const PROVIDER_HOSTS: Record<string, string[]> = {
  Anthropic: ["platform.claude.com"],
  OpenAI: ["developers.openai.com"],
  Google: ["aistudio.google.com", "ai.google.dev"],
};

describe("Quellen der Prompting-Anleitung", () => {
  it.each(Object.entries(GUIDE_SOURCES))("%s zeigt auf eine Seite des Anbieters", (_id, source) => {
    const url = new URL(source.url);
    expect(url.protocol).toBe("https:");
    expect(PROVIDER_HOSTS[source.publisher]).toContain(url.hostname);
    expect(source.title.length).toBeGreaterThan(5);
    expect(source.covers).toMatch(/^[A-Z].{40,}\.$/);
  });

  it("nennt einen Tag der letzten Prüfung, der nicht in der Zukunft liegt", () => {
    expect(GUIDE_SOURCES_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(GUIDE_SOURCES_CHECKED <= latestCalendarDate()).toBe(true);
  });

  it("nennt jede Adresse nur einmal", () => {
    const urls = Object.values(GUIDE_SOURCES).map((source) => source.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
