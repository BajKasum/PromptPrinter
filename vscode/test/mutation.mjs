// Breaks one barrier at a time and runs the tests (house rule). Every line must read "detected". Each mutation gets a copy of its own, so
// several run side by side and the sources stay untouched. Usage: npm run mutation
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PARALLEL = Math.max(1, Math.min(4, availableParallelism() - 1));
const TIMEOUT_MS = 30_000;

const MUTATIONS = [
  ["a project may set the server", "package.json", `"scope": "application"`, `"scope": "resource"`],
  ["runs away from the stored sign-in", "package.json", `["ui"]`, `["workspace"]`],
  ["starts with every window", "package.json", `"contributes": {`, `"activationEvents": ["*"],\n  "contributes": {`],
  ["sends before the yes", "src/app.mjs", `    if (!choice) return false;\n    await context.globalState.update(SENT_KEY, confirmed);`, `    await context.globalState.update(SENT_KEY, confirmed);`],
  ["asks for the yes only once, whoever receives it", "src/app.mjs", `context.globalState.get(SENT_KEY) === confirmed`, `context.globalState.get(SENT_KEY)`],
  ["address kept in the editor", "src/app.mjs", `createHash("sha256").update(JSON.stringify([server, recipient, me.email ?? null])).digest("hex")`, `JSON.stringify([server, recipient, me.email ?? null])`],
  ["the yes outlives the sign-out", "src/app.mjs", `    await context.globalState.update(SENT_KEY, undefined);\n`, ``],
  ["missing key or consent ignored", "src/app.mjs", `    if (refusal) {`, `    if (false) {`],
  ["signs out without asking", "src/app.mjs", `    if (!choice) return;\n    const result`, `    const result`],
  ["page opens although the code was closed", "src/app.mjs", `      if (!choice) return controller.abort();\n`, ``],
  ["long selection sent anyway", "src/app.mjs", `if (selected.length > MAX_USER_MESSAGE_CHARS)`, `if (false)`],
  ["half an answer offered", "src/app.mjs", `if (result.kind !== "done")`, `if (false)`],
  ["cut prompt offered without a word", "src/app.mjs", `offer(prompt, idea, result.truncated)`, `offer(prompt, idea, false)`],
  ["an error ends up in the file", "src/app.mjs", `await documents.textOf(from)`, `await documents.provideTextDocumentContent(from)`],
  ["inserts into one of our own tabs", "src/app.mjs", `new Set([SCHEME, "output"])`, `new Set(["output"])`],
  ["inserts into a file nobody sees", "src/app.mjs", `window.visibleTextEditors.find((editor) => editor === lastEditor)`, `lastEditor`],
  ["foreign control characters stay", "src/app.mjs", `sanitize(String(value ?? ""))`, `String(value ?? "")`],
  ["list asks the server while signed out", "src/saved-view.mjs", `        if (!signedIn) return [];\n`, ``],
  ["old search overwrites the new one", "src/pick.mjs", `      if (mine !== latest) return; // a newer search is on its way\n`, ``],
  ["editor filters the results again", "src/pick.mjs", `          alwaysShow: true,\n`, ``],
  ["title becomes a path", "src/documents.mjs", `.replace(/[\\\\/:*?"<>|\\s]+/g, " ")`, ``],
  ["setting for the server ignored", "src/connection.mjs", `serverSetting?.trim() || `, ``],
  ["looks like the terminal app", "src/connection.mjs", `"user-agent":`, `"x-agent":`],
  ["import left pointing outside", "scripts/build.mjs", "`${before}../cli/", "`${before}../../cli/src/"],
  ["marketplace manifest not escaped", "scripts/build.mjs", "`&#${c.charCodeAt(0)};`", "c"],
];

/** The exit code of the tests in `copy`. A barrier that is gone may leave a test waiting for ever, which counts as noticed. */
function runTests(copy) {
  const args = ["--test", "--test-force-exit", "--test-isolation=none", "--test-timeout=5000", "test/*.test.mjs"];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: join(copy, "vscode"), stdio: "ignore", timeout: TIMEOUT_MS });
    child.on("error", reject);
    child.on("exit", resolve);
  });
}

async function inCopy(change) {
  const copy = mkdtempSync(join(tmpdir(), "pp-mutation-"));
  try {
    for (const part of ["vscode", "cli/src", "cli/test/support", "extension/scripts"]) {
      cpSync(join(ROOT, part), join(copy, part), { recursive: true, filter: (path) => !/[\\/]dist$/.test(path) });
    }
    change(join(copy, "vscode"));
    return await runTests(copy);
  } finally {
    rmSync(copy, { recursive: true, force: true, maxRetries: 5 });
  }
}

// Without a mutation the copy has to pass, otherwise every line below would say "detected" for the wrong reason.
if ((await inCopy(() => {})) !== 0) throw new Error("the tests fail without any mutation");

let missed = 0;
const queue = [...MUTATIONS];
async function work() {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, file, from, to] = next;
    const status = await inCopy((folder) => {
      const original = readFileSync(join(folder, file), "utf8").replaceAll("\r\n", "\n");
      if (original.split(from).length !== 2) throw new Error(`${name}: the place in ${file} isn't there exactly once`);
      writeFileSync(join(folder, file), original.replace(from, () => to));
    });
    if (status === 0) missed += 1;
    console.log(`${status === 0 ? "MISSED  " : "detected"}  ${name}`);
  }
}
await Promise.all(Array.from({ length: PARALLEL }, work));
console.log(`${MUTATIONS.length - missed} of ${MUTATIONS.length} detected`);
process.exit(missed ? 1 : 0);
