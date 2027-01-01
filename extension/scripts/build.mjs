// Builds the package for each browser from src/: a folder to load by hand and the ZIP for the store, in dist/. Usage: npm run build
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { zip } from "./zip.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
export const BROWSERS = ["chrome", "firefox"];

/** The manifest without the keys that only the other browser reads. */
export function manifestFor(browser, source) {
  const { browser_specific_settings, minimum_chrome_version, background, ...rest } = source;
  const { service_worker, scripts, ...shared } = background;
  return browser === "chrome"
    ? { ...rest, minimum_chrome_version, background: { service_worker, ...shared } }
    : { ...rest, browser_specific_settings, background: { scripts, ...shared } };
}

/** All files of the package, sorted, with forward slashes. */
export function filesFor(browser) {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(SRC.length + 1).replaceAll("\\", "/"))
    .sort()
    .map((name) => {
      const data = readFileSync(join(SRC, name));
      if (name !== "manifest.json") return { name, data };
      return { name, data: Buffer.from(`${JSON.stringify(manifestFor(browser, JSON.parse(data)), null, 2)}\n`) };
    });
}

export function build(out = join(ROOT, "dist")) {
  rmSync(out, { recursive: true, force: true });
  return BROWSERS.map((browser) => {
    const files = filesFor(browser);
    for (const { name, data } of files) {
      const target = join(out, browser, name);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, data);
    }
    const { version } = JSON.parse(files.find((file) => file.name === "manifest.json").data);
    const archive = join(out, `promptprinter-${browser}-${version}.zip`);
    writeFileSync(archive, zip(files));
    return archive;
  });
}

if (import.meta.main) for (const archive of build()) console.log(archive);
