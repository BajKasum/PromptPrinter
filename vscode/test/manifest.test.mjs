import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { createApp } from "../src/app.mjs";
import { MESSAGES, languageOf } from "../src/messages.mjs";
import { createVscode } from "./support/fake-vscode.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));
const manifest = read("package.json");
const LANGUAGES = ["en", "de", "fr", "it", "es"];
const nlsFile = (lang) => (lang === "en" ? "package.nls.json" : `package.nls.${lang}.json`);

test("every command in the manifest exists, and the other way round", () => {
  const fake = createVscode();
  createApp(fake.vscode, { subscriptions: [], extension: { packageJSON: manifest } }).register();
  const declared = manifest.contributes.commands.map(({ command }) => command).sort();
  assert.deepEqual(fake.commands().sort(), declared);
  for (const entry of Object.values(manifest.contributes.menus).flat()) assert.ok(declared.includes(entry.command), entry.command);
});

test("a project can't choose the server, and no dependency comes along", () => {
  assert.equal(manifest.contributes.configuration.properties["promptprinter.serverUrl"].scope, "application");
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies, undefined);
});

test("it runs where the sign-in is stored, on the person's own computer", () => {
  assert.deepEqual(manifest.extensionKind, ["ui"]);
});

test("nothing runs by itself: only its own view and commands start it", () => {
  assert.equal(manifest.activationEvents, undefined);
});

test("the manifest's texts exist in every language", () => {
  const used = [...JSON.stringify(manifest).matchAll(/"%([\w.]+)%"/g)].map((match) => match[1]).sort();
  assert.deepEqual(readdirSync(new URL("..", import.meta.url)).filter((name) => name.startsWith("package.nls")).sort(), LANGUAGES.map(nlsFile).sort());
  for (const lang of LANGUAGES) {
    const texts = read(nlsFile(lang));
    assert.deepEqual(Object.keys(texts).sort(), used, lang);
    assert.ok(Object.values(texts).every((text) => text.trim()), lang);
    assert.match(texts.welcome, /\]\(command:promptprinter\.signIn\)/, lang);
  }
});

test("the running texts have the same keys and placeholders in every language", () => {
  const holes = (text) => [...new Set(text.match(/\{\w+\}/g))].sort();
  assert.deepEqual(Object.keys(MESSAGES), LANGUAGES);
  for (const lang of LANGUAGES) {
    assert.deepEqual(Object.keys(MESSAGES[lang]), Object.keys(MESSAGES.en), lang);
    for (const [key, text] of Object.entries(MESSAGES[lang])) {
      assert.ok(text.trim(), `${lang}.${key}`);
      assert.deepEqual(holes(text), holes(MESSAGES.en[key]), `${lang}.${key}`);
    }
  }
});

test("every text the code asks for exists", () => {
  const root = new URL("../src/", import.meta.url);
  const shared = ["account.mjs", "errors.mjs", "login.mjs"].map((name) => new URL(`../../cli/src/${name}`, import.meta.url));
  const own = readdirSync(root).map((name) => new URL(name, root));
  const asked = new Set();
  for (const file of [...own, shared[1]]) {
    for (const [, inside] of readFileSync(file, "utf8").matchAll(/\bt\(([^()]*)/g)) for (const [, key] of inside.matchAll(/"(\w+)"/g)) asked.add(key);
  }
  for (const [, key] of readFileSync(shared[0], "utf8").matchAll(/"(kontextTo\w+)"/g)) asked.add(key);
  for (const [, key] of readFileSync(shared[2], "utf8").matchAll(/: "(login\w+)"/g)) if (key !== "loginCancelled") asked.add(key);
  assert.ok(asked.size > 40, `only ${asked.size} found`);
  assert.deepEqual([...asked].filter((key) => !(key in MESSAGES.en)), []);
  assert.deepEqual(Object.keys(MESSAGES.en).filter((key) => !asked.has(key)), []);
});

test("the language of the editor becomes one of ours, otherwise English", () => {
  assert.deepEqual(["de", "en-us", "fr-CA", "pt-br", undefined, "constructor"].map(languageOf), ["de", "en", "fr", "en", "en", "en"]);
});
