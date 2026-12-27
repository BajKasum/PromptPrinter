// The prompts behind "Copy prompt" on /skill, /terminal and /mcp: a visitor pastes one into their coding agent, and the agent does
// the setup. Commands, names, version, folder and checksum come from skill-data.ts and terminal-data.ts, so a prompt can't say
// something else than the steps next to it. The prompts for the terminal app and the MCP server follow NPM_PUBLISHED like the pages.
import {
  SKILL_EXAMPLE,
  SKILL_FOLDER,
  SKILL_INSTALL_COMMAND,
  SKILL_NODE_MIN,
  SKILL_VERSION,
  SKILL_ZIP_SHA256,
  SKILL_ZIP_URL,
} from "./skill-data";
import {
  CLI_LOCAL_MODEL,
  CLI_NODE_MIN,
  CLI_NPX_COMMAND,
  CLI_PACKAGE,
  CLI_PATH_PLACEHOLDER,
  MCP_TOOLS,
  NPM_PUBLISHED,
  cliInstallSteps,
  cliLocalSteps,
  cliStartCommand,
  mcpSetup,
} from "./terminal-data";

/** Fixed, not siteUrl(): an agent only ever fetches from the official address, also when a self-hosted copy shows the page. */
export const OFFICIAL_SITE = "https://promptprinter.app";

/** A command or a file on its own lines, indented under its step. */
const block = (code: string, indent = 3) =>
  code
    .split("\n")
    .map((line) => " ".repeat(indent) + line)
    .join("\n");

const RULES = `Rules for the whole setup:
- Before you change anything, tell me briefly what you are going to do.
- Add to files and settings that exist, never overwrite them. If something with the same name is already there, show me and ask.
- Never ask me for a password, API key or token, and never write secrets into this chat or into a file.`;

const nodeStep = (min: number) =>
  `1. Check that Node ${min} or newer is installed (node --version). If it isn't, stop and tell me how to get it.`;

const HONEST_END = "Tell me honestly whether it worked. If something didn't, say what, and don't call it done.";

export function skillSetupPrompt(): string {
  // Without --target the installer also writes to ~/.agents/skills/pp, which the page doesn't mention.
  const install = `${SKILL_INSTALL_COMMAND} --target claude`;
  return `Install PromptPrinter's /pp skill for me (${OFFICIAL_SITE}/skill). It is made for Claude Code. If you are a different agent, tell me and ask before you go on.

${RULES}

Steps:
${nodeStep(SKILL_NODE_MIN)}
2. Download this file into a new, empty temporary folder:
${block(`${OFFICIAL_SITE}${SKILL_ZIP_URL}`)}
3. Work out the file's SHA-256. It has to be exactly:
${block(SKILL_ZIP_SHA256)}
   If it isn't, stop, tell me, and don't unpack or run anything.
4. Unpack the file and run this in the unpacked folder:
${block(install)}
   It puts the skill into ${SKILL_FOLDER}. If it says "skip", a skill named pp is already there: show me the message and ask. With my yes, --update replaces an older version of this skill. Don't use --force.
5. Check that ${SKILL_FOLDER}/SKILL.md exists and says version ${SKILL_VERSION}.

${HONEST_END} Then show me how to use it: I type /pp and what should happen next, for example "${SKILL_EXAMPLE}". If /pp doesn't show up, I restart Claude Code.`;
}

export function cliSetupPrompt(published: boolean = NPM_PUBLISHED): string {
  const start = cliStartCommand(published);
  const [pullModel, startLocal] = cliLocalSteps(published);
  const permission = published
    ? `\n   If npm lacks the permission to install globally, ask me instead of using sudo or an administrator terminal. It also runs without installing: ${CLI_NPX_COMMAND}`
    : "";
  return `Install PromptPrinter's terminal app for me (${OFFICIAL_SITE}/terminal).

${RULES}

Steps:
${nodeStep(CLI_NODE_MIN)}
2. ${published ? "Install the program" : "Get the program from GitHub and stay in its folder"}:
${block(cliInstallSteps(published)[0].code ?? "")}${permission}
3. Check that this prints a version number:
${block(`${start} --version`)}
4. Ask me which way I want to use it. I start the program myself, in a terminal of my own, because it waits for what I type.
   - With a PromptPrinter account: I run "${start}". It shows a code, I open the address next to it, sign in there and confirm the code myself. When I say I'm done, "${start} whoami" shows you whether it worked (it prints my email address).
   - Without an account, on a free model on my computer: check that Ollama is installed (ollama --version), and if it isn't, tell me how to get it. With my yes, download the model with "${pullModel.code}", it is large. Then I run "${startLocal.code}". If Ollama has several models, I add --model ${CLI_LOCAL_MODEL}.

${HONEST_END} Then show me how to use it: I type /pp and my idea.`;
}

export function mcpSetupPrompt(published: boolean = NPM_PUBLISHED): string {
  const setup = mcpSetup(published);
  const everywhere = setup.claudeCode.replace("mcp add ", "mcp add --scope user ");
  const desktop = JSON.parse(setup.claudeDesktop) as { mcpServers: Record<string, { command: string; args: string[] }> };
  const server = desktop.mcpServers[CLI_PACKAGE];
  const line = [server.command, ...server.args].join(" ");
  const source = published
    ? ""
    : `\n   The program comes from GitHub. Get it first, and use its folder instead of ${CLI_PATH_PLACEHOLDER} below:\n${block(cliInstallSteps(false)[0].code ?? "")}`;
  const windows = published
    ? `\n   On Windows, if the client can't start ${server.command}, use the command cmd with the arguments /c ${line}. Then look at the saved entry: it has to say /c, not C:/.`
    : "";
  return `Set up PromptPrinter's MCP server for me (${OFFICIAL_SITE}/mcp).

${RULES}
- The configuration can hold keys of other servers. Leave them alone and don't repeat them here.

Steps:
${nodeStep(CLI_NODE_MIN)}${source}
2. Work out which MCP client you are running in. If you aren't sure, ask me, don't guess.
3. Add the server there, next to what is already set up:
   - Claude Code: ask me whether I want it in this folder only or everywhere, then run one of these:
${block(`${setup.claudeCode}\n${everywhere}`, 5)}
   - Claude Desktop: Settings, Developer, open the configuration (claude_desktop_config.json) and add this entry to it:
${block(JSON.stringify(desktop), 5)}
   - Another client: add a stdio server with the same name, command and arguments, the way that client's documentation says.${windows}
4. The server uses the sign-in of the terminal app and needs a PromptPrinter account. Ask me to run this in a terminal of my own. It shows a code, I open the address next to it, sign in there and confirm the code myself:
${block(published ? CLI_NPX_COMMAND : cliStartCommand(false))}
5. Check that you now have the tools ${MCP_TOOLS.map((tool) => tool.name).join(", ")}. If you don't, ask me to restart the client and to tell you to go on. Then call ${MCP_TOOLS[1].name} once: if it says I'm not signed in, go back to step 4.

${HONEST_END}`;
}
