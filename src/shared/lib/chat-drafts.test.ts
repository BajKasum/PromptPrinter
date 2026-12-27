// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  claimDrafts,
  clearAllDrafts,
  DRAFT_MAX_AGE_MS,
  draftSlot,
  loadDraft,
  MAX_DRAFTS,
  removeDraft,
  removeProjectDrafts,
  saveDraft,
  watchSignOut,
} from "@/shared/lib/chat-drafts";
import { MAX_USER_MESSAGE_CHARS } from "@/shared/lib/chat-limits";

const ANNA = "user-anna";
const BEN = "user-ben";
const draftKeys = () => Object.keys(window.localStorage).filter((k) => k.startsWith("pp-chat-drafts"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-27T12:00:00Z"));
  window.localStorage.clear();
  claimDrafts(ANNA);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("chat drafts", () => {
  it("keeps one draft per chat, and one for each kind of new chat", () => {
    const slots = [draftSlot({ conversationId: "c1", projectId: "p1" }), draftSlot({ projectId: "p1" }), draftSlot({})];
    expect(new Set(slots).size).toBe(3);
    slots.forEach((slot, i) => saveDraft(ANNA, slot, `text ${i}`));
    expect(slots.map((slot) => loadDraft(ANNA, slot))).toEqual(["text 0", "text 1", "text 2"]);
    expect(loadDraft(ANNA, "c2")).toBeNull();
  });

  it("removes the draft when the box is emptied or the chat is deleted, and leaves the others", () => {
    for (const slot of ["a", "b", "c"]) saveDraft(ANNA, slot, slot);
    saveDraft(ANNA, "a", "  \n");
    removeDraft(ANNA, "b");
    expect(["a", "b", "c"].map((slot) => loadDraft(ANNA, slot))).toEqual([null, null, "c"]);
  });

  it("removes a deleted project's drafts, also those of its chats", () => {
    saveDraft(ANNA, "c1", "in the project", "p1");
    saveDraft(ANNA, draftSlot({ projectId: "p1" }), "new in the project", "p1");
    saveDraft(ANNA, "c2", "elsewhere", "p2");
    removeProjectDrafts(ANNA, "p1");
    expect(["c1", "new:p1", "c2"].map((slot) => loadDraft(ANNA, slot))).toEqual([null, null, "elsewhere"]);
  });

  it("drops the oldest draft when there are too many", () => {
    for (let i = 0; i <= MAX_DRAFTS; i++) {
      vi.advanceTimersByTime(1000);
      saveDraft(ANNA, `c${i}`, "text");
    }
    expect(MAX_DRAFTS).toBe(20);
    expect(loadDraft(ANNA, "c0")).toBeNull();
    expect(loadDraft(ANNA, "c1")).toBe("text");
    expect(loadDraft(ANNA, `c${MAX_DRAFTS}`)).toBe("text");
  });

  it("cuts a draft at the length of a message", () => {
    saveDraft(ANNA, "c1", "x".repeat(MAX_USER_MESSAGE_CHARS + 5));
    expect(loadDraft(ANNA, "c1")).toHaveLength(MAX_USER_MESSAGE_CHARS);
  });

  it("stops showing a draft after 7 days and erases it when the app opens", () => {
    saveDraft(ANNA, "old", "expired secret");
    vi.advanceTimersByTime(DRAFT_MAX_AGE_MS - 1);
    expect(loadDraft(ANNA, "old")).toBe("expired secret");
    vi.advanceTimersByTime(1);
    expect(DRAFT_MAX_AGE_MS).toBe(604_800_000);
    expect(loadDraft(ANNA, "old")).toBeNull();
    claimDrafts(ANNA);
    expect(JSON.stringify(window.localStorage)).not.toContain("expired secret");
  });

  it("does not count a draft dated in the future: with a corrected clock it would never expire", () => {
    saveDraft(ANNA, "new", "from tomorrow");
    vi.setSystemTime(Date.now() - 1);
    expect(loadDraft(ANNA, "new")).toBeNull();
  });

  it("never shows another account's draft and erases it when someone else signs in", () => {
    saveDraft(ANNA, "new", "Anna's text");
    expect(loadDraft(BEN, "new")).toBeNull();
    claimDrafts(BEN);
    expect(draftKeys()).toEqual([]);
  });

  it("leaves nothing behind after signing out, and a chat still on screen cannot write it back", () => {
    window.localStorage.setItem("theme", "dark");
    saveDraft(ANNA, "new", "text");
    window.localStorage.setItem(`pp-chat-drafts:${BEN}`, "{}");
    clearAllDrafts();
    saveDraft(ANNA, "new", "late write");
    expect(draftKeys()).toEqual([]);
    expect(window.localStorage.getItem("theme")).toBe("dark");
    claimDrafts(ANNA);
    saveDraft(ANNA, "new", "next session");
    expect(loadDraft(ANNA, "new")).toBe("next session");
  });

  it("stops writing when another tab signs out, but not when it only empties its last draft", () => {
    const stop = watchSignOut();
    const key = `pp-chat-drafts:${ANNA}`;
    saveDraft(ANNA, "new", "text");
    saveDraft(ANNA, "new", "");
    // Emptying the last draft must not look like a sign-out to other tabs.
    expect(window.localStorage.getItem(key)).toBe("{}");
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: "{}" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: null }));
    saveDraft(ANNA, "c1", "still allowed");
    expect(loadDraft(ANNA, "c1")).toBe("still allowed");

    window.localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: null }));
    saveDraft(ANNA, "c1", "late write");
    expect(draftKeys()).toEqual([]);
    stop();
  });

  it.each(["not json", "null", "[1]", '{"new":{"text":5,"at":1}}', '{"new":null}'])("ignores a broken entry: %s", (raw) => {
    window.localStorage.setItem(`pp-chat-drafts:${ANNA}`, raw);
    expect(loadDraft(ANNA, "new")).toBeNull();
    saveDraft(ANNA, "new", "text");
    expect(loadDraft(ANNA, "new")).toBe("text");
  });

  it("stops writing when another tab clears the whole storage", () => {
    const stop = watchSignOut();
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null }));
    saveDraft(ANNA, "new", "late write");
    expect(window.localStorage.getItem(`pp-chat-drafts:${ANNA}`)).toBeNull();
    stop();
  });

  it("does nothing and throws nothing when storage is blocked", () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    for (const method of ["getItem", "setItem", "removeItem", "key"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(blocked);
    }
    expect(() => {
      claimDrafts(ANNA);
      saveDraft(ANNA, "new", "text");
      removeDraft(ANNA, "new");
      clearAllDrafts();
    }).not.toThrow();
    expect(loadDraft(ANNA, "new")).toBeNull();
  });
});
