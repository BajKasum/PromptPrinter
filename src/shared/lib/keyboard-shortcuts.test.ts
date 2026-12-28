import { describe, expect, it } from "vitest";
import { LOCALES } from "@/shared/i18n/locales";
import { de } from "@/shared/i18n/messages/de";
import { en } from "@/shared/i18n/messages/en";
import { es } from "@/shared/i18n/messages/es";
import { fr } from "@/shared/i18n/messages/fr";
import { it as italian } from "@/shared/i18n/messages/it";
import { KEYBOARD_SHORTCUTS, MOD_SHORTCUTS, OVERVIEW_KEY, listedKeys, shortcutKeys } from "./keyboard-shortcuts";

const ids = KEYBOARD_SHORTCUTS.map((entry) => entry.id);
const byId = (id: string) => KEYBOARD_SHORTCUTS.find((entry) => entry.id === id)!;

describe("shortcutKeys", () => {
  it("shows symbols on a Mac, shift first", () => {
    expect(shortcutKeys({ key: "k", shift: false }, true, "Ctrl")).toEqual(["⌘", "K"]);
    expect(shortcutKeys({ key: "u", shift: true }, true, "Ctrl")).toEqual(["⇧", "⌘", "U"]);
  });

  it("spells the keys out elsewhere, with the language's name for Ctrl", () => {
    expect(shortcutKeys({ key: "k", shift: false }, false, "Ctrl")).toEqual(["Ctrl", "K"]);
    expect(shortcutKeys({ key: "u", shift: true }, false, "Strg")).toEqual(["Strg", "Shift", "U"]);
  });
});

describe("KEYBOARD_SHORTCUTS", () => {
  it("lists every id once", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lists every shortcut with Ctrl or ⌘ with the keys its listener waits for", () => {
    for (const [id, press] of Object.entries(MOD_SHORTCUTS)) expect(byId(id), id).toEqual({ id, press });
  });

  it("names the key that opens the list", () => {
    expect(listedKeys(byId("overview"), false, "Ctrl")).toEqual([OVERVIEW_KEY]);
  });

  it("shows keys without Ctrl or ⌘ the same everywhere", () => {
    for (const mac of [true, false]) expect(listedKeys(byId("lineBreak"), mac, "Ctrl")).toEqual(["Shift", "Enter"]);
  });

  it.each(LOCALES)("%s has a text for each entry and none without an entry", (locale) => {
    const { items } = { de, en, es, fr, it: italian }[locale].shortcuts;
    expect(Object.keys(items).sort()).toEqual([...ids].sort());
    for (const { what, detail } of Object.values(items)) {
      expect(what.trim()).not.toBe("");
      expect(detail.trim()).not.toBe("");
    }
  });
});
