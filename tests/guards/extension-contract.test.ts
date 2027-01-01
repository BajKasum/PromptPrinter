import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_CHARS, NEW_CHAT, ideaUrl } from "../../extension/src/idea-url.js";
import { MAX_USER_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { LOCALES } from "@/shared/i18n/locales";
import { CUT_MARK, ideaFromHash } from "@/shared/lib/idea-handoff";
import { isAppPath } from "@/shared/lib/app-routes";

// The extension in extension/ goes to the browser stores without the web part and therefore never imports it. All the two share is the
// address of a new chat; installed copies keep the old one, so a change here breaks them for everyone who hasn't updated.
const received = (selection: string) => ideaFromHash(new URL(ideaUrl(selection)).hash);

describe("the address the browser extension opens", () => {
  it("leads to the new chat, a page behind the sign-in", () => {
    expect(NEW_CHAT).toBe("https://promptprinter.app/chats/new");
    expect(isAppPath(new URL(NEW_CHAT).pathname)).toBe(true);
  });

  it("brings the selection into the app unchanged", () => {
    const text = "50% of A&B = C#1?\nSecond line: äöü 😀 \"<b>\"";
    expect(received(text)).toBe(text);
  });

  it("is long enough for the app to cut a long selection itself, with its mark", () => {
    expect(MAX_CHARS).toBeGreaterThan(MAX_USER_MESSAGE_CHARS);
    const idea = received("x".repeat(50_000));
    expect(idea).toHaveLength(MAX_USER_MESSAGE_CHARS);
    expect(idea?.endsWith(CUT_MARK)).toBe(true);
  });

  it("speaks the languages of the app", () => {
    expect(readdirSync("extension/src/_locales").sort()).toEqual([...LOCALES].sort());
  });
});
