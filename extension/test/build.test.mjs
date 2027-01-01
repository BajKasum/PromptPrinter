import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, test } from "node:test";
import { crc32, inflateRawSync } from "node:zlib";
import { build, filesFor } from "../scripts/build.mjs";

const out = mkdtempSync(join(tmpdir(), "pp-extension-"));
after(() => rmSync(out, { recursive: true, force: true }));
const archives = build(out);

/** Reads a ZIP through its central directory, like an unpacker. */
function unzip(buffer) {
  const end = buffer.lastIndexOf("PK\x05\x06", undefined, "latin1");
  let at = buffer.readUInt32LE(end + 16);
  return Array.from({ length: buffer.readUInt16LE(end + 10) }, () => {
    assert.equal(buffer.toString("latin1", at, at + 4), "PK\x01\x02");
    const nameLength = buffer.readUInt16LE(at + 28);
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength);
    const local = buffer.readUInt32LE(at + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26);
    const data = inflateRawSync(buffer.subarray(start, start + buffer.readUInt32LE(at + 20)));
    assert.equal(data.length, buffer.readUInt32LE(at + 24));
    assert.equal(crc32(data), buffer.readUInt32LE(at + 16));
    at += 46 + nameLength;
    return { name, data };
  });
}

const manifestOf = (browser) => JSON.parse(filesFor(browser).find((file) => file.name === "manifest.json").data);

test("one archive per browser, with the version in its name", () => {
  assert.deepEqual(
    archives.map((path) => basename(path)),
    ["promptprinter-chrome-0.1.0.zip", "promptprinter-firefox-0.1.0.zip"]
  );
});

test("the archive holds exactly the files of the folder, the manifest at the top", () => {
  for (const [i, browser] of ["chrome", "firefox"].entries()) {
    const files = unzip(readFileSync(archives[i]));
    assert.deepEqual(files, filesFor(browser).map(({ name, data }) => ({ name, data })));
    assert.ok(files.some((file) => file.name === "manifest.json"));
    for (const { name, data } of files) assert.deepEqual(readFileSync(join(out, browser, name)), data, name);
  }
});

test("each browser gets only its own keys", () => {
  const chrome = manifestOf("chrome");
  assert.deepEqual(chrome.background, { service_worker: "background.js", type: "module" });
  assert.equal(chrome.browser_specific_settings, undefined);
  assert.equal(chrome.minimum_chrome_version, "121");
  const firefox = manifestOf("firefox");
  assert.deepEqual(firefox.background, { scripts: ["background.js"], type: "module" });
  assert.equal(firefox.browser_specific_settings.gecko.id, "extension@promptprinter.app");
  assert.equal(firefox.minimum_chrome_version, undefined);
  for (const manifest of [chrome, firefox]) assert.deepEqual(manifest.permissions, ["contextMenus"]);
});

test("the same sources give the same bytes", () => {
  const first = archives.map((path) => readFileSync(path));
  assert.deepEqual(build(out).map((path) => readFileSync(path)), first);
});
