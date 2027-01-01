// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUT_MARK, IDEA_MAX_AGE_MS, clearIdea, ideaFromHash, keepIdea, takeIdea } from "./idea-handoff";
import { clearAllDrafts } from "./chat-drafts";
import { MAX_USER_MESSAGE_CHARS } from "./chat-limits";

const hashOf = (text: string) => `#idea=${encodeURIComponent(text)}`;
const visit = (url: string) => window.history.replaceState(null, "", url);
const address = () => window.location.pathname + window.location.search + window.location.hash;

beforeEach(() => {
  vi.useFakeTimers();
  window.sessionStorage.clear();
  visit("/chats/new");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("ideaFromHash", () => {
  it("liest den Text wörtlich, auch Zeichen mit eigener Bedeutung in Adressen", () => {
    for (const text of ["C++ & 100 % #1 = ?", "Zeile 1\nZeile 2\tTab", "Grüße 👩‍💻", "<img src=x onerror=alert(1)>"]) {
      expect(ideaFromHash(hashOf(text))).toBe(text);
    }
  });

  it("nimmt nichts bei leerem Wert, kaputter Kodierung oder anderem Fragment", () => {
    for (const hash of ["", "#", "#idea=", hashOf("  \n "), "#idea=%E0%A4%A", "#idea=100%", "#api-keys", "#x&idea=a"]) {
      expect(ideaFromHash(hash)).toBeNull();
    }
  });

  it("kürzt auf die Grenze des Chats, sichtbar und ohne halbes Zeichen", () => {
    expect(ideaFromHash(hashOf("a".repeat(MAX_USER_MESSAGE_CHARS)))).toBe("a".repeat(MAX_USER_MESSAGE_CHARS));
    const cut = ideaFromHash(hashOf("a".repeat(MAX_USER_MESSAGE_CHARS + 1)))!;
    expect(cut).toHaveLength(MAX_USER_MESSAGE_CHARS);
    expect(cut.endsWith(CUT_MARK)).toBe(true);
    for (const shift of ["", "a"]) {
      const emoji = ideaFromHash(hashOf(shift + "😀".repeat(MAX_USER_MESSAGE_CHARS)))!;
      expect(emoji.length).toBeLessThanOrEqual(MAX_USER_MESSAGE_CHARS);
      expect(() => encodeURIComponent(emoji)).not.toThrow();
    }
  });

  it("entfernt unsichtbare Zeichen, in denen Anweisungen stecken könnten", () => {
    const hidden = [..."ignore"].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("");
    expect(ideaFromHash(hashOf(`Hallo${hidden} \u202eWelt\u0000\r\nneu`))).toBe("Hallo Welt\nneu");
    expect(ideaFromHash(hashOf(hidden))).toBeNull();
  });
});

describe("der Weg in den Chat", () => {
  it("nimmt den Text aus der Adresse, ohne die Query zu verlieren", () => {
    visit(`/chats/new?a=1${hashOf("Idee")}`);
    expect(takeIdea()).toBe("Idee");
    vi.runAllTimers();
    expect(address()).toBe("/chats/new?a=1");
    expect(takeIdea()).toBeNull();
  });

  it("räumt auch einen unlesbaren Wert weg und lässt fremde Fragmente stehen", () => {
    visit("/chats/new#idea=%E0%A4%A");
    expect(takeIdea()).toBeNull();
    vi.runAllTimers();
    expect(address()).toBe("/chats/new");
    visit("/chats/new#other");
    expect(takeIdea()).toBeNull();
    vi.runAllTimers();
    expect(address()).toBe("/chats/new#other");
  });

  it("übersteht die Anmeldung und gilt genau einmal", () => {
    visit(`/login?next=%2Fchats%2Fnew${hashOf("Idee")}`);
    keepIdea();
    vi.runAllTimers();
    expect(address()).toBe("/login?next=%2Fchats%2Fnew");
    // The next sign-in page has no fragment any more and must not drop the text.
    visit("/login/second-factor?next=%2Fchats%2Fnew");
    keepIdea();
    visit("/chats/new");
    expect(takeIdea()).toBe("Idee");
    expect(window.sessionStorage.length).toBe(0);
    expect(takeIdea()).toBeNull();
  });

  it("vergisst ihn nach einer Stunde, beim Abmelden und bei einem kaputten Eintrag", () => {
    const keep = () => {
      visit(`/login${hashOf("Idee")}`);
      keepIdea();
      vi.runAllTimers();
    };
    keep();
    vi.setSystemTime(Date.now() + IDEA_MAX_AGE_MS);
    expect(takeIdea()).toBeNull();
    keep();
    clearAllDrafts();
    expect(takeIdea()).toBeNull();
    for (const broken of ["{", "null", '{"text":1,"at":1}', `{"text":"x","at":${Date.now() + 60_000}}`]) {
      window.sessionStorage.setItem("pp-idea", broken);
      expect(takeIdea()).toBeNull();
    }
  });

  it("wirft nicht, wenn der Browser den Speicher sperrt", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    visit(`/login${hashOf("Idee")}`);
    expect(() => keepIdea()).not.toThrow();
    expect(() => clearIdea()).not.toThrow();
    expect(takeIdea()).toBe("Idee");
  });
});
