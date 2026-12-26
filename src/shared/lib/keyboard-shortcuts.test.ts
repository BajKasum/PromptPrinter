import { describe, expect, it } from "vitest";
import { KEYBOARD_SHORTCUTS, formatEntryKeys, helpEntryKeys } from "./keyboard-shortcuts";
import { de } from "@/shared/i18n/messages/de";

const entry = (id: string) => KEYBOARD_SHORTCUTS.find((e) => e.id === id)!;

describe("KEYBOARD_SHORTCUTS", () => {
  it("lists the account menu shortcuts the help page used to miss", () => {
    expect(KEYBOARD_SHORTCUTS.map((e) => e.id)).toEqual([
      "commandPalette",
      "sidebar",
      "settings",
      "usage",
      "savedPrompts",
      "shortcutsDialog",
      "sendMessage",
      "lineBreak",
      "close",
    ]);
  });

  it("has a label and a detail for every entry", () => {
    for (const e of KEYBOARD_SHORTCUTS) {
      expect(de.shortcuts.actions[e.id]).toBeTruthy();
      expect(de.shortcuts.details[e.id]).toBeTruthy();
    }
  });
});

describe("formatEntryKeys", () => {
  it("shows the platform in use in the dialog", () => {
    expect(formatEntryKeys(entry("commandPalette"), true)).toBe("⌘K");
    expect(formatEntryKeys(entry("commandPalette"), false, "Ctrl")).toBe("Ctrl+K");
    expect(formatEntryKeys(entry("usage"), true)).toBe("⇧⌘U");
    expect(formatEntryKeys(entry("usage"), false, "Ctrl")).toBe("Ctrl+Shift+U");
    expect(formatEntryKeys(entry("settings"), false)).toBe("Strg+,");
  });

  it("spells plain keys the same on every platform", () => {
    expect(formatEntryKeys(entry("shortcutsDialog"), true)).toBe("?");
    expect(formatEntryKeys(entry("lineBreak"), false)).toBe("Shift+Enter");
    expect(formatEntryKeys(entry("close"), true)).toBe("Esc");
  });
});

describe("helpEntryKeys", () => {
  it("shows both platforms on the help page", () => {
    expect(helpEntryKeys(entry("commandPalette"))).toBe("⌘K / Ctrl+K");
    expect(helpEntryKeys(entry("savedPrompts"))).toBe("⇧⌘S / Ctrl+Shift+S");
    expect(helpEntryKeys(entry("sendMessage"))).toBe("Enter");
  });
});
