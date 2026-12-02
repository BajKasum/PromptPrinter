import { afterEach, describe, expect, it, vi } from "vitest";
import { latestCalendarDate } from "./article-date";

afterEach(() => {
  vi.useRealTimers();
});

describe("latestCalendarDate", () => {
  it.each([
    ["2026-12-02T09:59:59.999Z", "2026-12-02"],
    ["2026-12-02T10:00:00.000Z", "2026-12-03"],
    ["2026-12-02T23:59:59.999Z", "2026-12-03"],
    ["2026-12-03T00:00:00.000Z", "2026-12-03"],
    ["2026-11-30T10:00:00.000Z", "2026-12-01"],
    ["2026-12-31T10:00:00.000Z", "2027-01-01"],
    ["2028-02-28T10:00:00.000Z", "2028-02-29"],
    ["2027-02-28T10:00:00.000Z", "2027-03-01"],
  ])("returns the latest calendar date at %s", (instant, expected) => {
    expect(latestCalendarDate(new Date(instant))).toBe(expected);
  });

  it("uses the current clock and rejects dates beyond the latest calendar date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T10:00:00.000Z"));

    const today = latestCalendarDate();

    expect("2026-12-02" <= today).toBe(true);
    expect("2026-12-03" <= today).toBe(true);
    expect("2026-12-04" <= today).toBe(false);
  });
});
