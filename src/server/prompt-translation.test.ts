import { describe, expect, it } from "vitest";
import { hasTranslatableText, markPrompt, restorePrompt, translationMessage, translationSystem } from "@/server/prompt-translation";
import { findPlaceholders, placeholderHits } from "@/shared/lib/placeholders";

const FENCE = "```ts\n// Say hello to [name]\nconst x = list[0]; // note\n```";
const PROMPT = `# Task
Write to [landlord's name] about [topic]. Read src/app/page.tsx and https://example.com/a_b?q=1.

${FENCE}

Use \`npm test\`, customer_id, startTime and {{note}}. Sign with [topic] and [my name].`;

/** A model that translates by shouting: every word outside the marks changes, the marks stay. */
const shout = (marked: string) => marked.replace(/⟦[^⟦⟧]*⟧|[^⟦⟧]+/g, (part) => (part.startsWith("⟦") ? part : part.toUpperCase()));

const translate = (prompt: string, model: (marked: string) => string = shout) => {
  const source = markPrompt(prompt);
  return restorePrompt(model(source.marked), source, prompt);
};

describe("markPrompt", () => {
  it.each([
    ["fenced code", FENCE],
    ["code in tildes", "~~~\nhello\n~~~"],
    ["inline code", "`npm run build`"],
    ["a web address", "https://example.com/path?a=b"],
    ["a mail address", "team@example.com"],
    ["a file path", "src/app/page.tsx"],
    ["a file name", "schema.sql"],
    ["a route", "/api/bookings"],
    ["snake_case", "customer_id"],
    ["upper snake_case", "MAX_RETRIES"],
    ["camelCase", "startTime"],
    ["a template variable", "{{first name}}"],
    ["a tag", "<example>"],
    ["a placeholder", "[landlord's name]"],
  ])("keeps %s away from the translation", (_name, passage) => {
    const { kept } = markPrompt(`Please look at\n${passage}\nand answer.`);
    expect(kept).toEqual([passage]);
  });

  it.each(["and/or", "he/she", "MitarbeiterInnen", "24/7", "Dear Sir or Madam, hello.", "[1] and [2, 3]", "a < b and c > d", "3.5 per cent"])(
    "leaves ordinary text to the model: %s",
    (text) => expect(markPrompt(text)).toEqual({ marked: text, kept: [] })
  );

  it("keeps an unclosed fence to the end", () => {
    expect(markPrompt("Look:\n```\nhello\nthere").kept).toEqual(["```\nhello\nthere"]);
  });

  it("shows the model what a placeholder stands for, but not the code", () => {
    const { marked } = markPrompt(PROMPT);
    expect(marked).toContain("landlord's name⟧");
    expect(marked).not.toContain("Say hello");
  });

  it("knows when nothing is left to translate", () => {
    expect(hasTranslatableText(markPrompt(`${FENCE}\n[name]`))).toBe(false);
    expect(hasTranslatableText(markPrompt(`${FENCE}\nHello`))).toBe(true);
  });

  it("stays quick with hostile text of the greatest length", () => {
    const started = performance.now();
    for (const piece of ["`a", "a_", "aA", "a/", "[a", "<a ", "a.", "/a", "{a", "a@a."]) markPrompt(piece.repeat(20_000 / piece.length));
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe("restorePrompt", () => {
  it("returns code byte for byte and the placeholders in the same number and order", () => {
    const result = translate(PROMPT)!;
    expect(result).toContain("WRITE TO [landlord's name] ABOUT [topic]");
    expect(result).toContain(FENCE);
    for (const same of ["src/app/page.tsx", "https://example.com/a_b?q=1.", "`npm test`", "customer_id", "startTime", "{{note}}"]) {
      expect(result).toContain(same);
    }
    expect(findPlaceholders(result)).toEqual(findPlaceholders(PROMPT));
    expect(placeholderHits(result).map((h) => h.label)).toEqual(placeholderHits(PROMPT).map((h) => h.label));
  });

  it("keeps Windows line breaks inside a code block", () => {
    const code = "```\r\nhello\r\n```";
    expect(translate(`Look:\r\n${code}\r\nDone`)).toContain(code);
  });

  it("ignores a label the model translated", () => {
    expect(translate("Write to [name]", () => "Schreib an ⟦1: Name⟧")).toBe("Schreib an [name]");
  });

  it("lets names change places, because grammar needs it", () => {
    expect(translate("Copy a.ts to b.ts", () => "Nach ⟦2⟧ kopierst du ⟦1⟧")).toBe("Nach b.ts kopierst du a.ts");
  });

  it("takes off a frame the model put around its answer", () => {
    expect(translate("Hello [name]", () => "<prompt>\nHallo ⟦1⟧\n</prompt>")).toBe("Hallo [name]");
    expect(translate("Hello [name]", () => "```text\nHallo ⟦1⟧\n```")).toBe("Hallo [name]");
  });

  it.each([
    ["a mark is missing", "Hallo ⟦1⟧"],
    ["a mark comes twice", "Hallo ⟦1⟧ ⟦2⟧ ⟦2⟧"],
    ["a mark is invented", "Hallo ⟦1⟧ ⟦2⟧ ⟦3⟧"],
    ["a mark is broken", "Hallo ⟦1⟧ ⟦2⟧ ⟦"],
    ["placeholders change places", "Hallo ⟦2⟧ ⟦1⟧"],
    ["a placeholder is added", "Hallo ⟦1⟧ ⟦2⟧ [Ort]"],
    ["a placeholder is no longer recognised", "Hallo ⟦1⟧ x⟦2⟧"],
    ["a code block is added", "Hallo ⟦1⟧ ⟦2⟧\n```\ncode\n```\nEnde"],
    ["nothing came", "  "],
  ])("is no translation if %s", (_name, reply) => {
    expect(translate("Hello [name] [place]", () => reply)).toBeNull();
  });

  it.each([["is lost", "Öffne ⟦1⟧"], ["comes twice", "Öffne ⟦1⟧, ⟦2⟧ und ⟦2⟧"]])("is no translation if a file name %s", (_name, reply) => {
    expect(translate("Open a.ts and b.ts", () => reply)).toBeNull();
  });

  it("does not mistake the marks' own characters in a prompt for marks", () => {
    expect(translate("Set ⟦1⟧ here")).toBe("SET ⟦1⟧ HERE");
  });
});

it("names the language and frames the text", () => {
  expect(translationSystem("French")).toContain("Translate it into French");
  expect(translationMessage(markPrompt("Hello"))).toBe("<prompt>\nHello\n</prompt>");
});
