import { describe, expect, it } from "vitest";
import { KEYBOARD_SHORTCUTS } from "@/shared/lib/keyboard-shortcuts";
import { secondaryNav } from "./nav";

// The list behind "?" and on the help page against the navigation that listens: neither names a shortcut the other doesn't have.

/** Shortcuts that open something instead of a page of the account menu. */
const NO_PAGE = ["palette", "sidebar"];

describe("secondaryNav and the list of shortcuts", () => {
  it("name the same pages with the same keys", () => {
    const inNav = secondaryNav.flatMap(({ labelKey, shortcut }) => (shortcut ? [{ id: labelKey, press: shortcut }] : []));
    const inList = KEYBOARD_SHORTCUTS.filter((entry) => "press" in entry && !NO_PAGE.includes(entry.id));
    expect(inList).toEqual(inNav);
    expect(inNav).toHaveLength(3);
  });
});
