import { describe, expect, it } from "vitest";
import { isTyping } from "./shortcuts";

describe("isTyping", () => {
  function target(html: string) {
    document.body.innerHTML = html;
    return document.querySelector("[data-t]");
  }

  it.each([
    "<input data-t>",
    "<textarea data-t></textarea>",
    "<select data-t></select>",
    "<div contenteditable data-t></div>",
    '<div contenteditable="plaintext-only"><b data-t></b></div>',
  ])("counts %s as a field", (html) => {
    expect(isTyping(target(html))).toBe(true);
  });

  it.each([
    "<button data-t></button>",
    '<div contenteditable="false" data-t></div>',
    '<div contenteditable><div contenteditable="false"><b data-t></b></div></div>',
  ])("does not count %s", (html) => {
    expect(isTyping(target(html))).toBe(false);
  });

  it("does not count the window or nothing at all", () => {
    expect(isTyping(window)).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
});
