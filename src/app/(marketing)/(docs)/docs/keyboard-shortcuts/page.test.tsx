import { render, screen, within } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { en } from "@/shared/i18n/messages/en";
import { KEYBOARD_SHORTCUTS } from "@/shared/lib/keyboard-shortcuts";
import Page from "./page";

describe("Hilfe /docs/keyboard-shortcuts", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      }
    );
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  /** The table's rows: the keys per system, the action and its detail. */
  function rows() {
    render(<Page />);
    const [, ...body] = within(screen.getByRole("table")).getAllByRole("row");
    const texts = (row: HTMLElement, tag: string) => Array.from(row.querySelectorAll(tag), (cell) => cell.textContent);
    return body.map((row) => {
      const [what, detail] = texts(row, "span");
      return { keys: texts(row, "kbd"), what, detail };
    });
  }

  it("shows the same entries as the dialog in the app, in the same order and with its English texts", () => {
    expect(rows().map(({ what, detail }) => ({ what, detail }))).toEqual(
      KEYBOARD_SHORTCUTS.map(({ id }) => en.shortcuts.items[id])
    );
  });

  it("names the keys for both systems, once where they are the same", () => {
    const keys = Object.fromEntries(rows().map((row) => [row.what, row.keys]));
    const { items } = en.shortcuts;
    expect(keys[items.palette.what]).toEqual(["⌘ K", "Ctrl + K"]);
    expect(keys[items.settings.what]).toEqual(["⌘ ,", "Ctrl + ,"]);
    expect(keys[items.usage.what]).toEqual(["⇧ ⌘ U", "Ctrl + Shift + U"]);
    expect(keys[items.savedPrompts.what]).toEqual(["⇧ ⌘ S", "Ctrl + Shift + S"]);
    expect(keys[items.lineBreak.what]).toEqual(["Shift + Enter"]);
    expect(keys[items.overview.what]).toEqual(["?"]);
  });
});
