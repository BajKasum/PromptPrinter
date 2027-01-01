import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, posix } from "node:path";
import { after, test } from "node:test";
import { build, packageFiles, vsixManifest } from "../scripts/build.mjs";

const out = mkdtempSync(join(tmpdir(), "pp-vsix-"));
after(() => rmSync(out, { recursive: true, force: true }));

const files = packageFiles();
const names = files.map(({ name }) => name);
const read = (name) => files.find((file) => file.name === name).data.toString("utf8");

test("the package holds the extension, its texts and the modules it uses, and nothing else", () => {
  for (const name of names) assert.match(name, /^(package\.json|package\.nls(\.\w\w)?\.json|README\.md|LICENSE|media\/(icon\.png|view\.svg)|(src|cli)\/[\w-]+\.mjs)$/);
  for (const name of ["package.json", "README.md", "LICENSE", "media/icon.png", "src/extension.mjs", "cli/session.mjs"]) assert.ok(names.includes(name), name);
  // The terminal's own parts stay out: it starts programs and reads the project.
  for (const name of ["cli/context.mjs", "cli/agents.mjs", "cli/system.mjs", "cli/cli.mjs"]) assert.ok(!names.includes(name), name);
});

test("every import leads to a file in the package, to Node or to the editor", () => {
  for (const name of names.filter((file) => file.endsWith(".mjs"))) {
    for (const [, path] of read(name).matchAll(/from "([^"]+)"/g)) {
      if (path.startsWith("node:")) continue;
      if (path === "vscode") assert.equal(name, "src/extension.mjs");
      else assert.ok(names.includes(posix.join(posix.dirname(name), path)), `${name}: ${path}`);
    }
  }
});

test("the packaged manifest loses only what this folder needs", () => {
  const source = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const packaged = JSON.parse(read("package.json"));
  const { private: _private, scripts: _scripts, ...rest } = source;
  assert.deepEqual(packaged, rest);
  assert.ok(names.includes(packaged.main.slice(2)));
});

test("links in the README are complete, a marketplace shows it without the repository", () => {
  for (const [, target] of read("README.md").matchAll(/\]\(([^)]+)\)/g)) assert.match(target, /^(https:\/\/|#)/);
});

test("the marketplace manifest names what the package says, with special characters escaped", () => {
  const manifest = JSON.parse(read("package.json"));
  const xml = vsixManifest(manifest, { description: `a <b> & "c"` });
  assert.match(xml, new RegExp(`Id="promptprinter" Version="${manifest.version}" Publisher="promptprinter"`));
  assert.ok(xml.includes("a &#60;b&#62; &#38; &#34;c&#34;"));
  for (const [, path] of xml.matchAll(/Path="extension\/([^"]+)"/g)) assert.ok(names.includes(path), path);
});

test("the same sources give the same bytes", () => {
  const first = build(out);
  assert.match(basename(first), /^promptprinter-\d+\.\d+\.\d+\.vsix$/);
  const bytes = readFileSync(first);
  assert.deepEqual(readFileSync(build(out)), bytes);
});
