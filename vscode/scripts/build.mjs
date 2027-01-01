// Builds the package from this folder and the modules of the terminal app it uses: dist/extension/ to run from, and the .vsix for the
// marketplaces. Usage: npm run build
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { zip } from "../../extension/scripts/zip.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "../cli/src");
const IMPORT = /(from ")([^"]+)(")/g;
const CLI_PREFIX = "../../cli/src/";

const text = (data) => data.toString("utf8").replaceAll("\r\n", "\n");

/** The manifest without what only this folder needs. */
export function packagedManifest(source) {
  const { private: _private, scripts: _scripts, ...rest } = source;
  return rest;
}

/** All files of the extension. `src/` keeps its place, the modules of the terminal app move to `cli/` inside the package. */
export function packageFiles() {
  const files = new Map();
  const queue = [];
  files.set("package.json", `${JSON.stringify(packagedManifest(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"))), null, 2)}\n`);
  for (const name of readdirSync(ROOT).filter((file) => /^(README\.md|LICENSE|package\.nls.*\.json)$/.test(file))) {
    files.set(name, text(readFileSync(join(ROOT, name))));
  }
  for (const name of readdirSync(join(ROOT, "media"))) {
    const data = readFileSync(join(ROOT, "media", name));
    files.set(`media/${name}`, name.endsWith(".svg") ? text(data) : data);
  }
  for (const name of readdirSync(join(ROOT, "src"))) {
    const code = text(readFileSync(join(ROOT, "src", name))).replace(IMPORT, (whole, before, path, after) => {
      if (!path.startsWith(CLI_PREFIX)) return whole;
      queue.push(path.slice(CLI_PREFIX.length));
      return `${before}../cli/${path.slice(CLI_PREFIX.length)}${after}`;
    });
    files.set(`src/${name}`, code);
  }
  // Only what is really imported, directly or through another module.
  for (const name of queue) {
    if (files.has(`cli/${name}`)) continue;
    const code = text(readFileSync(join(CLI, name)));
    files.set(`cli/${name}`, code);
    for (const [, , path] of code.matchAll(IMPORT)) if (path.startsWith("./")) queue.push(path.slice(2));
  }
  return [...files]
    .map(([name, data]) => ({ name, data: Buffer.from(data) }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

const escape = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** What a marketplace reads before it opens the extension itself. */
export function vsixManifest(manifest, { description }) {
  const property = (id, value) => `      <Property Id="Microsoft.VisualStudio.${id}" Value="${escape(value)}" />`;
  const asset = (type, path) => `    <Asset Type="Microsoft.VisualStudio.${type}" Path="extension/${path}" Addressable="true" />`;
  return `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${manifest.name}" Version="${manifest.version}" Publisher="${manifest.publisher}" />
    <DisplayName>${escape(manifest.displayName)}</DisplayName>
    <Description xml:space="preserve">${escape(description)}</Description>
    <Tags>${escape(manifest.keywords.join(","))}</Tags>
    <Categories>${escape(manifest.categories.join(","))}</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <License>extension/LICENSE</License>
    <Icon>extension/${manifest.icon}</Icon>
    <Properties>
${[
  property("Code.Engine", manifest.engines.vscode),
  property("Code.ExtensionKind", manifest.extensionKind.join(",")),
  property("Services.Links.Source", manifest.repository.url),
  property("Services.Links.GitHub", manifest.repository.url),
  property("Services.Links.Support", manifest.bugs.url),
  property("Services.Links.Learn", manifest.homepage),
  property("Services.GitHubFlavoredMarkdown", "true"),
  property("Services.Content.Pricing", "Free"),
].join("\n")}
    </Properties>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code" />
  </Installation>
  <Dependencies />
  <Assets>
${[
  asset("Code.Manifest", "package.json"),
  asset("Services.Content.Details", "README.md"),
  asset("Services.Content.License", "LICENSE"),
  asset("Services.Icons.Default", manifest.icon),
].join("\n")}
  </Assets>
</PackageManifest>
`;
}

const TYPES = { json: "application/json", md: "text/markdown", mjs: "application/javascript", png: "image/png", svg: "image/svg+xml", vsixmanifest: "text/xml" };

const contentTypes = () => `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
${Object.entries(TYPES).map(([extension, type]) => `  <Default Extension=".${extension}" ContentType="${type}" />`).join("\n")}
  <Override PartName="/extension/LICENSE" ContentType="text/plain" />
</Types>
`;

export function build(out = join(ROOT, "dist")) {
  rmSync(out, { recursive: true, force: true });
  const files = packageFiles();
  for (const { name, data } of files) {
    const target = join(out, "extension", name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
  const read = (name) => JSON.parse(files.find((file) => file.name === name).data);
  const manifest = read("package.json");
  const archive = join(out, `promptprinter-${manifest.version}.vsix`);
  writeFileSync(
    archive,
    zip([
      { name: "extension.vsixmanifest", data: Buffer.from(vsixManifest(manifest, read("package.nls.json"))) },
      { name: "[Content_Types].xml", data: Buffer.from(contentTypes()) },
      ...files.map(({ name, data }) => ({ name: `extension/${name}`, data })),
    ])
  );
  return archive;
}

if (import.meta.main) console.log(build());
