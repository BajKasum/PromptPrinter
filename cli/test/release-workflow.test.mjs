import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Veröffentlichen ist Kasums Entscheid (CLAUDE.md). Der Workflow darf deshalb nur auf einen Tag hin laufen, den jemand von
// Hand setzt, meldet sich bei npm per OIDC an (ein Token im Repo wäre ein zweiter Weg an ihm vorbei) und legt die Fassung
// nur gestuft ab: erschienen ist sie erst mit seiner Freigabe auf npmjs.com.
const workflow = readFileSync(new URL("../../.github/workflows/cli-release.yml", import.meta.url), "utf8");
/** Ohne Kommentarzeilen, damit eine Erklärung im Text nichts erfüllt und nichts verletzt. */
const code = workflow.split(/\r?\n/).filter((line) => !line.trimStart().startsWith("#")).join("\n");

test("der Release-Workflow startet nur mit einem Versions-Tag", () => {
  const trigger = /^on:\n([\s\S]*?)^\S/m.exec(code)?.[1];
  assert.equal(trigger?.trim(), 'push:\n    tags: ["cli-v*.*.*"]');
});

test("der Release-Workflow kennt kein npm-Token", () => {
  assert.doesNotMatch(code, /secrets\.|NODE_AUTH_TOKEN|NPM_TOKEN|_authToken/);
  assert.match(code, /^ {6}id-token: write$/m);
  assert.match(code, /^permissions:\n {2}contents: read\n/m);
});

test("der Release-Workflow veröffentlicht nie direkt, er legt mit Provenance zur Freigabe ab", () => {
  assert.match(code, /^ {8}run: npm stage publish --provenance --access public$/m);
  assert.doesNotMatch(code, /npm publish\b/);
});
