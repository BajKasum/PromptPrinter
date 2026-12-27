import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { OFFICIAL_SITE, cliSetupPrompt, mcpSetupPrompt, skillSetupPrompt } from "./agent-setup-prompts";
import { SKILL_FOLDER, SKILL_INSTALL_STEPS, SKILL_NODE_MIN, SKILL_VERSION, SKILL_ZIP_SHA256, SKILL_ZIP_URL } from "./skill-data";
import { CLI_NODE_MIN, MCP_TOOLS, cliInstallSteps, cliLocalSteps, cliStartCommand, mcpSetup } from "./terminal-data";

// Visitors paste these texts into an agent that carries them out. So every command has to be the one from the page, and the rules
// that protect the visitor have to stand in each prompt.

const all = [
  ["skill", skillSetupPrompt()],
  ["cli", cliSetupPrompt(true)],
  ["cli aus dem Quellcode", cliSetupPrompt(false)],
  ["mcp", mcpSetupPrompt(true)],
  ["mcp aus dem Quellcode", mcpSetupPrompt(false)],
] as const;

/** The lines of a prompt without their indentation: a command has to stand alone on its line, so it can be run as it is. */
const linesOf = (prompt: string) => prompt.split("\n").map((line) => line.trim());

describe.each(all)("Prompt %s", (_name, prompt) => {
  it("trägt die Schutzregeln", () => {
    expect(prompt).toContain("Before you change anything, tell me briefly what you are going to do.");
    expect(prompt).toContain("never overwrite them");
    expect(prompt).toContain("Never ask me for a password, API key or token, and never write secrets into this chat or into a file.");
    expect(prompt).toContain("Tell me honestly whether it worked.");
  });

  it("nennt die Node-Version und keinen fremden Host", () => {
    expect(SKILL_NODE_MIN).toBe(CLI_NODE_MIN);
    expect(prompt).toContain(`Node ${CLI_NODE_MIN} or newer`);
    const hosts = [...prompt.matchAll(/https?:\/\/[^/\s)]+/g)].map((match) => match[0]);
    expect(hosts[0]).toBe(OFFICIAL_SITE);
    expect(hosts.filter((host) => host !== OFFICIAL_SITE && host !== "https://github.com")).toEqual([]);
  });

  it("hat keine leeren Einsetzungen und bleibt überschaubar", () => {
    expect(prompt).not.toMatch(/undefined|null|\[object|\$\{/);
    expect(prompt.length).toBeLessThan(2600);
  });
});

describe("Prompt für den Skill", () => {
  const prompt = skillSetupPrompt();
  const lines = linesOf(prompt);

  it("lädt das ZIP der Seite, vergleicht die Prüfsumme vor dem Auspacken und bricht sonst ab", () => {
    expect(lines).toContain(`https://promptprinter.app${SKILL_ZIP_URL}`);
    expect(lines).toContain(SKILL_ZIP_SHA256);
    expect(prompt).toContain("If it isn't, stop, tell me, and don't unpack or run anything.");
    expect(prompt.indexOf(SKILL_ZIP_SHA256)).toBeLessThan(prompt.indexOf("Unpack the file"));
  });

  it("nimmt den Befehl der Seite, prüft Ordner und Version und ersetzt nichts ungefragt", () => {
    expect(lines).toContain(`${SKILL_INSTALL_STEPS[1].code} --target claude`);
    expect(prompt).toContain(`${SKILL_FOLDER}/SKILL.md exists and says version ${SKILL_VERSION}`);
    expect(prompt).toContain("Don't use --force.");
  });

  const home = mkdtempSync(join(tmpdir(), "pp-setup-"));
  afterAll(() => rmSync(home, { recursive: true, force: true }));

  it("der Befehl legt den Skill nur dort ab, wo der Prompt es sagt", () => {
    const args = lines.find((line) => line.startsWith("node install.mjs"))!.split(" ").slice(2);
    execFileSync(process.execPath, [join(process.cwd(), "skill", "install.mjs"), ...args, "--home", home]);
    expect(readdirSync(home)).toEqual([".claude"]);
    expect(readdirSync(join(home, ...SKILL_FOLDER.split("/").slice(1)))).toContain("SKILL.md");
  });
});

describe("Prompt für die Terminal-App", () => {
  it.each([true, false])("nimmt Installation und Start der Seite (auf npm: %s)", (published) => {
    const prompt = cliSetupPrompt(published);
    const lines = linesOf(prompt);
    for (const line of cliInstallSteps(published)[0].code!.split("\n")) expect(lines).toContain(line);
    expect(lines).toContain(`${cliStartCommand(published)} --version`);
    expect(prompt).toContain(`I run "${cliStartCommand(published)}"`);
    const [pull, start] = cliLocalSteps(published);
    expect(prompt).toContain(`With my yes, download the model with "${pull.code}"`);
    expect(prompt).toContain(`"${start.code}"`);
  });

  it("überlässt Start und Anmeldung dem Nutzer", () => {
    expect(cliSetupPrompt()).toContain("I start the program myself, in a terminal of my own");
    expect(cliSetupPrompt()).toContain("sign in there and confirm the code myself");
  });
});

describe("Prompt für den MCP-Server", () => {
  it.each([true, false])("nimmt die Einrichtung der Seite (auf npm: %s)", (published) => {
    const prompt = mcpSetupPrompt(published);
    const lines = linesOf(prompt);
    const setup = mcpSetup(published);
    expect(lines).toContain(setup.claudeCode);
    expect(lines).toContain(setup.claudeCode.replace("add ", "add --scope user "));
    expect(lines.filter((line) => line.startsWith("{")).map((line) => JSON.parse(line))).toEqual([
      JSON.parse(setup.claudeDesktop),
    ]);
  });

  it("fragt bei unklarem Client nach und wiederholt keine fremden Keys", () => {
    expect(mcpSetupPrompt()).toContain("Work out which MCP client you are running in. If you aren't sure, ask me, don't guess.");
    expect(mcpSetupPrompt()).toContain("keys of other servers. Leave them alone and don't repeat them here.");
  });

  it("überlässt die Anmeldung dem Nutzer und prüft danach die Werkzeuge", () => {
    const prompt = mcpSetupPrompt();
    expect(prompt).toContain("sign in there and confirm the code myself");
    for (const tool of MCP_TOOLS) expect(prompt).toContain(tool.name);
  });
});

// With the package withdrawn, no prompt may send an agent to a foreign package of the same name.
it("nennt ohne npm-Paket weder npm install noch npx", () => {
  expect(cliSetupPrompt(false) + mcpSetupPrompt(false)).not.toMatch(/\bnpm install\b|\bnpx\b/);
  expect(cliSetupPrompt(true) + mcpSetupPrompt(true)).not.toMatch(/git clone|bin\/promptprinter\.mjs/);
});
