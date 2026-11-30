// Die Befehle der Seiten /terminal (im Header "CLI") und /mcp und der Hilfe /docs/terminal-and-mcp, an einer Stelle
// und gegen das Programm in `cli/` dieses Repos gelesen (README, package.json: Befehl `promptprinter`, Einstieg die Datei promptprinter.mjs im
// Ordner bin, Node 22 oder neuer, keine Abhängigkeiten; ohne Konto `--local` mit `--base-url`, `--model` und dem
// Key nur in `PROMPTPRINTER_API_KEY`).
//
// Das Paket liegt als `promptprinter` auf npm, alle drei zeigen die Installation von dort. Mit NPM_PUBLISHED =
// false zeigen sie die Installation aus dem Quellcode, etwa wenn das Paket zurückgezogen ist: ein fremdes Paket
// gleichen Namens soll niemand wegen dieser Seiten installieren. Wer den Schalter stellt, zieht in
// shared/lib/docs-nav.ts `updated` des Artikels nach; die Tests daneben halten beide Zustände fest.

export const NPM_PUBLISHED = true;

export const CLI_REPO_URL = "https://github.com/BajKasum/PromptPrinter";
/** Der Ordner des Programms im Repo, für den Link "auf GitHub". */
export const CLI_SOURCE_URL = `${CLI_REPO_URL}/tree/main/cli`;
export const CLI_PACKAGE = "promptprinter";
export const CLI_NODE_MIN = 22;

/** Der Platzhalter für den Ordner des Programms im geklonten Repo. */
export const CLI_PATH_PLACEHOLDER = "/path/to/PromptPrinter/cli";

export type InstallStep = { title: string; body: string; code?: string };

export function cliInstallSteps(published: boolean = NPM_PUBLISHED): InstallStep[] {
  if (published) {
    return [
      {
        title: "Install",
        body: `Node ${CLI_NODE_MIN} or newer, then install it once, globally. Without installing, npx ${CLI_PACKAGE} works too.`,
        code: `npm install -g ${CLI_PACKAGE}`,
      },
      {
        title: "Start and sign in",
        body: "On the first start I show you a code. You open the address shown next to it, sign in and confirm the code. You never type a password into the terminal.",
        code: CLI_PACKAGE,
      },
      {
        title: "Get going",
        body: "Type /pp and your idea. I ask a quick question, then your prompt is there.",
        code: "/pp An invitation to our club's summer party",
      },
    ];
  }
  return [
    {
      title: "Download",
      body: `The program isn't on npm yet, so you get it straight from GitHub. You need Node ${CLI_NODE_MIN} or newer, nothing else.`,
      code: `git clone --depth 1 ${CLI_REPO_URL}.git\ncd PromptPrinter/cli`,
    },
    {
      title: "Start and sign in",
      body: "On the first start I show you a code. You open the address shown next to it, sign in and confirm the code. You never type a password into the terminal.",
      code: "node bin/promptprinter.mjs",
    },
    {
      title: "Get going",
      body: "Type /pp and your idea. I ask a quick question, then your prompt is there.",
      code: "/pp An invitation to our club's summer party",
    },
  ];
}

/** Der Befehl, der die Terminal-App startet, je nach Stand. */
export function cliStartCommand(published: boolean = NPM_PUBLISHED): string {
  return published ? CLI_PACKAGE : "node bin/promptprinter.mjs";
}

/** Mit `--local` ohne `--base-url`: Ollama auf diesem Rechner, über die Chat-Schnittstelle von OpenAI. */
export const CLI_LOCAL_DEFAULT_BASE_URL = "http://localhost:11434/v1";

/**
 * Der einzige Weg für einen Key mit `--local`: diese Umgebungsvariable. Als Argument landete er im Verlauf der Shell
 * und in der Prozessliste, deshalb kennt das Programm kein Argument dafür.
 */
export const CLI_LOCAL_KEY_ENV = "PROMPTPRINTER_API_KEY";

/** Das freie Modell, mit dem das README in cli/ den Weg ohne Konto zeigt. */
export const CLI_LOCAL_MODEL = "qwen3";

/**
 * Finn ohne Konto (`--local`): an einem Modell auf dem eigenen Rechner oder an jedem Server mit der Chat-Schnittstelle
 * von OpenAI. Nichts davon geht an PromptPrinter. Der Code kommt aus der Installation oben (cliInstallSteps).
 */
export function cliLocalSteps(published: boolean = NPM_PUBLISHED): InstallStep[] {
  const start = `${cliStartCommand(published)} --local`;
  return [
    {
      title: "Get a model",
      body: "Install Ollama and get a free model. It then runs on your own computer.",
      code: `ollama pull ${CLI_LOCAL_MODEL}`,
    },
    {
      title: "Start me without an account",
      body: `${published ? "After the installation above" : "In the folder from step 1 above"}, with --local. Without further options I talk to Ollama at ${CLI_LOCAL_DEFAULT_BASE_URL}. If it has exactly one model, I take that one; if it has several, you tell me which with --model.`,
      code: start,
    },
    {
      title: "Another server",
      body: `Any server with OpenAI's chat interface works too, LM Studio for example, with --base-url. If it needs a key, the key goes into the environment variable ${CLI_LOCAL_KEY_ENV}, never into an argument: there it would end up in your shell history.`,
      code: `${start} --base-url http://localhost:1234/v1`,
    },
  ];
}

/** Was man im Programm tippt. Reihenfolge wie im README des Repos. */
export const CLI_COMMANDS = [
  { command: "/pp <idea>", body: "A new prompt: I ask a quick question, then I write it." },
  {
    command: "/pp --kontext <idea>",
    body: "I also read your project in the current folder. You see first what goes along, and nothing is sent until you confirm with y (j in German).",
  },
  { command: "/copy", body: "Copies the last prompt to the clipboard." },
  { command: "/save", body: "Saves the last prompt as a Markdown file in the current folder." },
  { command: "/an claude", body: "Hands the finished prompt to Claude Code." },
  { command: "/an codex", body: "Hands the finished prompt to Codex." },
] as const;

/** Die Werkzeuge, die der MCP-Server anbietet (`promptprinter mcp`, stdio). */
export const MCP_TOOLS = [
  {
    name: "create_prompt",
    body: "Your agent gives me an idea, I give back a finished prompt. If something important is missing, I say what.",
  },
  { name: "list_saved_prompts", body: "Shows the prompts you saved." },
  { name: "get_saved_prompt", body: "Fetches a saved prompt in full." },
] as const;

export type McpSetup = { claudeCode: string; claudeDesktop: string };

/** Die Einrichtung in Claude Code (ein Befehl) und Claude Desktop (JSON), je nach Stand. */
export function mcpSetup(published: boolean = NPM_PUBLISHED): McpSetup {
  if (published) {
    return {
      claudeCode: `claude mcp add ${CLI_PACKAGE} -- npx -y ${CLI_PACKAGE} mcp`,
      claudeDesktop: JSON.stringify(
        { mcpServers: { [CLI_PACKAGE]: { command: "npx", args: ["-y", CLI_PACKAGE, "mcp"] } } },
        null,
        2
      ),
    };
  }
  const entry = `${CLI_PATH_PLACEHOLDER}/bin/promptprinter.mjs`;
  return {
    claudeCode: `claude mcp add ${CLI_PACKAGE} -- node ${entry} mcp`,
    claudeDesktop: JSON.stringify(
      { mcpServers: { [CLI_PACKAGE]: { command: "node", args: [entry, "mcp"] } } },
      null,
      2
    ),
  };
}
