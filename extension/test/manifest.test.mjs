import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("src/manifest.json"));
const LOCALES = ["de", "en", "es", "fr", "it"];

test("the only permission is the context menu", () => {
  assert.deepEqual(manifest.permissions, ["contextMenus"]);
});

// A list of everything that may stand in the manifest: host permissions, content scripts, optional permissions or web-accessible files
// would be a new key and need a decision, not only a commit.
test("the manifest has no key beyond the known ones", () => {
  assert.deepEqual(Object.keys(manifest).sort(), [
    "background",
    "browser_specific_settings",
    "default_locale",
    "description",
    "homepage_url",
    "icons",
    "manifest_version",
    "minimum_chrome_version",
    "name",
    "permissions",
    "version",
  ]);
});

test("Firefox is told that the selected text leaves the extension", () => {
  assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions, { required: ["websiteContent"] });
});

test("the version is the one of package.json", () => {
  assert.equal(manifest.version, JSON.parse(read("package.json")).version);
});

test("every icon is a PNG of the size it is listed with", () => {
  assert.ok(manifest.icons["128"]);
  for (const [size, path] of Object.entries(manifest.icons)) {
    const png = readFileSync(new URL(`../src/${path}`, import.meta.url));
    assert.equal(png.toString("latin1", 1, 4), "PNG");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], path);
  }
});

test("all five languages of the app have every text", () => {
  assert.deepEqual(readdirSync(new URL("../src/_locales", import.meta.url)).sort(), LOCALES);
  for (const locale of LOCALES) {
    const messages = JSON.parse(read(`src/_locales/${locale}/messages.json`));
    assert.deepEqual(Object.keys(messages).sort(), ["extensionDescription", "menuEntry"], locale);
    for (const { message } of Object.values(messages)) assert.ok(message.trim(), locale);
    // The limit of the Chrome Web Store.
    assert.ok(messages.extensionDescription.message.length <= 132, locale);
    assert.match(messages.menuEntry.message, /PromptPrinter/);
  }
});

test("the code loads and sends nothing", () => {
  const files = readdirSync(new URL("../src", import.meta.url)).filter((name) => name.endsWith(".js"));
  assert.ok(files.length >= 2);
  for (const file of files) {
    assert.doesNotMatch(read(`src/${file}`), /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts|eval|storage)\b|import\(/, file);
  }
  assert.ok(existsSync(new URL("../src/background.js", import.meta.url)));
});
