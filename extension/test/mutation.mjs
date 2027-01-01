// Breaks one barrier at a time, runs the tests and restores the source (house rule). Every line must read "detected". Usage: npm run mutation
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const MUTATIONS = [
  ["a second permission", "src/manifest.json", `["contextMenus"]`, `["contextMenus", "activeTab"]`],
  ["host permissions", "src/manifest.json", `"permissions":`, `"host_permissions": ["<all_urls>"],\n  "permissions":`],
  ["no data declaration for Firefox", "src/manifest.json", `["websiteContent"]`, `["none"]`],
  ["version differs from package.json", "src/manifest.json", `"version": "0.1.0"`, `"version": "0.1.1"`],
  ["entry on every right-click", "src/background.js", `["selection"]`, `["all"]`],
  ["entry added twice after an update", "src/background.js", `chrome.contextMenus.removeAll(() => {`, `(async (add) => add())(() => {`],
  ["foreign entry opens a tab", "src/background.js", `if (info.menuItemId !== MENU_ID) return;`, ``],
  ["window of the click ignored", "src/background.js", `windowId: tab.windowId, `, ``],
  ["window -1 handed on", "src/background.js", `tab?.windowId >= 0 && tab.index >= 0`, `tab`],
  ["the code sends something", "src/background.js", `const MENU_ID`, `const send = () => fetch("https://example.com");\nconst MENU_ID`],
  ["text in the query", "src/idea-url.js", `#idea=`, `?idea=`],
  ["text not encoded", "src/idea-url.js", `encodeURIComponent(text.toWellFormed())`, `text`],
  ["half a character throws", "src/idea-url.js", `.toWellFormed()`, ``],
  ["no upper limit", "src/idea-url.js", `.slice(0, MAX_CHARS)`, ``],
  ["cut through a character", "src/idea-url.js", `.replace(/[\\ud800-\\udbff]$/, "")`, ``],
  ["empty selection as an idea", "src/idea-url.js", `.trim()`, ``],
  ["Chrome gets Firefox's keys", "scripts/build.mjs", `{ ...rest, minimum_chrome_version, background: { service_worker, ...shared } }`, `source`],
  ["wrong checksum in the archive", "scripts/zip.mjs", `crc32(data)`, `0`],
];

let missed = 0;
for (const [name, file, from, to] of MUTATIONS) {
  const original = readFileSync(file, "utf8");
  if (original.split(from).length !== 2) throw new Error(`${name}: the place in ${file} isn't there exactly once`);
  let status;
  try {
    writeFileSync(file, original.replace(from, () => to));
    ({ status } = spawnSync(process.execPath, ["--test", "test/*.test.mjs"], { stdio: "ignore" }));
  } finally {
    writeFileSync(file, original);
  }
  if (status === 0) missed += 1;
  console.log(`${status === 0 ? "MISSED  " : "detected"}  ${name}`);
}
console.log(`${MUTATIONS.length - missed} of ${MUTATIONS.length} detected`);
process.exit(missed ? 1 : 0);
