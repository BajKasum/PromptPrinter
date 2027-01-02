import { describe, expect, it } from "vitest";
import { WHATS_NEW_ENTRIES, WHATS_NEW_PATH, WHATS_NEW_UPDATED } from "./whats-new";

describe("What's new", () => {
  it("lists at least the two verified example entries, newest first", () => {
    expect(WHATS_NEW_ENTRIES.length).toBeGreaterThanOrEqual(2);
    const dates = WHATS_NEW_ENTRIES.map((entry) => entry.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(WHATS_NEW_UPDATED).toBe(dates[0]);
  });

  it("gives every entry a valid date and non-empty text", () => {
    for (const entry of WHATS_NEW_ENTRIES) {
      expect(entry.date, entry.title).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(`${entry.date}T00:00:00Z`)), entry.title).toBe(false);
      expect(entry.title.trim(), entry.date).not.toBe("");
      expect(entry.body.trim(), entry.title).not.toBe("");
      if (entry.link) {
        expect(entry.link.href, entry.title).toMatch(/^\//);
        expect(entry.link.label.trim(), entry.title).not.toBe("");
      }
    }
  });

  it("keeps the page address in one place", () => {
    expect(WHATS_NEW_PATH).toBe("/whats-new");
  });
});
