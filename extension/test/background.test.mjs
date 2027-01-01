import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { MAX_CHARS, NEW_CHAT, ideaUrl } from "../src/idea-url.js";

// The browser's side, as far as background.js uses it.
const listeners = {};
const calls = [];
const event = (name) => ({ addListener: (listener) => (listeners[name] = listener) });
globalThis.chrome = {
  runtime: { onInstalled: event("installed") },
  i18n: { getMessage: (key) => `text of ${key}` },
  contextMenus: {
    onClicked: event("clicked"),
    removeAll: (done) => (calls.push(["removeAll"]), done()),
    create: (entry) => calls.push(["create", entry]),
  },
  tabs: { create: (tab) => calls.push(["tab", tab]) },
};
await import("../src/background.js");
beforeEach(() => (calls.length = 0));

const click = (selectionText, tab, menuItemId = "make-prompt") => listeners.clicked({ menuItemId, selectionText }, tab);

test("one menu entry, only on selected text", () => {
  listeners.installed({ reason: "install" });
  assert.deepEqual(calls, [
    ["removeAll"],
    ["create", { id: "make-prompt", title: "text of menuEntry", contexts: ["selection"] }],
  ]);
});

test("a click opens the chat next to the tab, in the same window", () => {
  click("An idea", { windowId: 7, index: 2 });
  assert.deepEqual(calls, [["tab", { url: `${NEW_CHAT}#idea=An%20idea`, windowId: 7, index: 3 }]]);
});

test("without a real tab the browser picks the place", () => {
  click("a", undefined);
  click("a", { windowId: -1, index: -1 });
  assert.deepEqual(calls, [
    ["tab", { url: `${NEW_CHAT}#idea=a` }],
    ["tab", { url: `${NEW_CHAT}#idea=a` }],
  ]);
});

test("a click on another entry does nothing", () => {
  click("a", undefined, "other");
  assert.deepEqual(calls, []);
});

test("the text stands in the fragment, never in the query, and survives the way", () => {
  const text = "50% of A&B = C#1?\nZweite Zeile: äöü 😀 \"<b>\" + 'x'";
  const url = new URL(ideaUrl(text));
  assert.equal(url.origin + url.pathname, "https://promptprinter.app/chats/new");
  assert.equal(url.search, "");
  assert.equal(decodeURIComponent(url.hash.slice("#idea=".length)), text);
});

test("nothing readable selected: a new chat without an idea", () => {
  for (const empty of [undefined, "", " \n\t "]) assert.equal(ideaUrl(empty), NEW_CHAT);
});

test("a very long text is cut, never through a character", () => {
  const idea = (text) => decodeURIComponent(new URL(ideaUrl(text)).hash.slice("#idea=".length));
  assert.equal(idea("x".repeat(MAX_CHARS + 5)).length, MAX_CHARS);
  assert.equal(idea("x".repeat(MAX_CHARS - 1) + "😀"), "x".repeat(MAX_CHARS - 1));
});

test("half a character in the selection doesn't break the click", () => {
  assert.equal(ideaUrl("a\ud83db"), `${NEW_CHAT}#idea=a%EF%BF%BDb`);
});
