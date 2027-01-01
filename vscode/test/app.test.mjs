import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { session, sse, startStub, turn } from "../../cli/test/support/stub-server.mjs";
import { createApp } from "../src/app.mjs";
import { pickSaved } from "../src/pick.mjs";
import { createEditor, createVscode } from "./support/fake-vscode.mjs";

const ID = "b0000000-0000-4000-8000-000000000001";
const PROMPTS = [
  { id: ID, title: "Code\nreview", createdAt: "2027-01-01T10:00:00Z", content: "You are a reviewer.\u202e Cost: $1 {x}" },
  { id: "b0000000-0000-4000-8000-000000000002", title: "Letter", createdAt: "2026-12-01T10:00:00Z", content: "Write a letter." },
];
const ROW = { id: ID, title: "Code review" };
const FINISHED = "Here it is:\n```text\nYou are an expert.\n```";

/** The extension against the terminal app's stub server, over real HTTP and with a session folder of its own. */
async function start(t, { signedIn = true, state = {}, ...options } = {}) {
  const stub = await startStub({ prompts: PROMPTS, ...state });
  const dir = mkdtempSync(join(tmpdir(), "pp-vscode-"));
  t.after(async () => {
    await stub.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const file = join(dir, "session.json");
  if (signedIn) writeFileSync(file, JSON.stringify({ server: stub.url, ...session("a1", "r1") }));
  const fake = createVscode({ serverUrl: stub.url, ...options });
  const memory = new Map();
  const context = {
    subscriptions: [],
    extension: { packageJSON: { version: "9.9.9" } },
    globalState: { get: (key) => memory.get(key), update: async (key, value) => void memory.set(key, value) },
  };
  createApp(fake.vscode, context, {
    env: { PROMPTPRINTER_CONFIG_DIR: dir },
    debounceMs: 0,
    login: { wait: (_ms, _value, { signal }) => sleep(5, undefined, { signal }) },
  }).register();
  const chats = () => stub.requests.filter((request) => request.url === "/api/chat");
  return { ...fake, stub, file, memory, chats };
}

test("the list shows the saved prompts, without control characters and as plain text", async (t) => {
  const app = await start(t);
  const rows = await app.rows();
  assert.deepEqual(rows.map((row) => row.title), ["Code review", "Letter"]);
  assert.equal(app.log.context["promptprinter.signedIn"], true);
  const item = app.view().provider.getTreeItem(rows[0]);
  assert.equal(item.description, "2027-01-01");
  assert.equal(item.tooltip, "You are a reviewer. Cost: $1 {x}");
  const [request] = app.stub.requests;
  assert.equal(request.headers["user-agent"], "promptprinter-vscode/9.9.9");
  assert.equal(request.headers.authorization, "Bearer a1");
});

test("signed out, the list is empty and nothing is requested", async (t) => {
  const app = await start(t, { signedIn: false });
  assert.deepEqual(await app.rows(), []);
  assert.equal(app.log.context["promptprinter.signedIn"], false);
  assert.equal(app.view().message, undefined);
  assert.equal(app.stub.requests.length, 0);
});

test("the search goes to the server and says what it looks for", async (t) => {
  const app = await start(t, { answers: [" letter ", "nothing like it", ""] });
  await app.run("search");
  assert.deepEqual((await app.rows()).map((row) => row.title), ["Letter"]);
  assert.equal(app.view().description, "Search: letter");
  await app.run("search");
  assert.deepEqual(await app.rows(), []);
  assert.equal(app.view().message, "No saved prompt matches.");
  await app.run("search");
  assert.equal((await app.rows()).length, 2);
  assert.equal(app.view().description, undefined);
});

test("a failing list says why instead of staying empty", async (t) => {
  const app = await start(t, { state: { promptsStatus: 429, promptsBody: { kind: "rate_limited", retryAfter: 7 } } });
  assert.deepEqual(await app.rows(), []);
  assert.equal(app.view().message, "Too many requests. Try again in 7 seconds.");
});

test("a saved prompt lands at the cursor as it is, the selection stays", async (t) => {
  const editor = createEditor("const a = 1;", { selected: "a" });
  const app = await start(t, { editor });
  await app.run("insert", ROW);
  assert.equal(editor.text, "const a = 1;You are a reviewer. Cost: $1 {x}");
});

test("from one of our own tabs it goes to the file beside it", async (t) => {
  const editor = createEditor("x");
  const app = await start(t, { editor });
  await app.run("show", ROW);
  const [tab] = app.log.shown;
  assert.equal(tab.text, "You are a reviewer. Cost: $1 {x}");
  assert.equal(tab.uri.path, "/Code review.md");
  const ours = createEditor("", { scheme: "promptprinter" });
  app.vscode.window.visibleTextEditors.push(ours);
  app.focus(ours);
  await app.run("insert", tab.uri);
  assert.equal(editor.text, "xYou are a reviewer. Cost: $1 {x}");
  assert.equal(ours.text, "");
});

test("a file that is no longer on screen gets nothing", async (t) => {
  const editor = createEditor("x");
  const app = await start(t, { editor, answers: ["Copy"] });
  app.vscode.window.visibleTextEditors.length = 0;
  app.focus(undefined);
  await app.run("insert", ROW);
  assert.equal(editor.text, "x");
  assert.equal(app.log.clipboard, "You are a reviewer. Cost: $1 {x}");
});

test("a read-only file offers the clipboard", async (t) => {
  const app = await start(t, { editor: createEditor("x", { writable: false }), answers: ["Copy"] });
  await app.run("insert", ROW);
  assert.match(app.log.messages[0].text, /could not be inserted/);
  assert.equal(app.log.clipboard, "You are a reviewer. Cost: $1 {x}");
});

test("an error is shown in the tab, but never inserted from there", async (t) => {
  const editor = createEditor("x");
  const app = await start(t, { editor });
  await app.run("show", ROW);
  const { uri } = app.log.shown[0];
  app.stub.state.promptsStatus = 429;
  assert.match((await app.vscode.workspace.openTextDocument(uri)).text, /Too many requests/);
  await app.run("insert", uri);
  assert.equal(editor.text, "x");
  assert.match(app.log.messages.at(-1).text, /Too many requests/);
});

test("without a row the command offers a list that searches the whole text", async (t) => {
  let picked;
  const app = await start(t, {
    answers: [
      async (pick) => {
        while (pick.items.length !== 2) await sleep(2);
        pick.type("write a");
        while (pick.items.length !== 1) await sleep(2);
        assert.equal(pick.items[0].alwaysShow, true);
        picked = pick;
        pick.accept(pick.items[0]);
      },
    ],
  });
  await app.run("copy");
  assert.equal(app.log.clipboard, "Write a letter.");
  assert.equal(picked.disposed, true);
});

test("a slow answer to an old search doesn't replace the new one", async () => {
  const release = {};
  const load = ({ query }) => new Promise((resolve) => (release[query] = () => resolve([{ id: query, title: query, createdAt: "", preview: "" }])));
  let pick;
  const fake = createVscode({ answers: [(created) => void (pick = created)] });
  const chosen = pickSaved(fake.vscode, { load, describe: String, t: String, debounceMs: 0 });
  pick.type("new");
  while (!release.new) await sleep(1);
  release.new();
  await sleep(1);
  release[""]();
  await sleep(1);
  assert.deepEqual(pick.items.map((item) => item.label), ["new"]);
  pick.hide();
  assert.equal(await chosen, undefined);
});

test("a title never becomes a path", async (t) => {
  const app = await start(t);
  await app.run("show", { id: ID, title: "../../a: b/c\\d" });
  await app.run("show", { id: ID, title: " " });
  assert.deepEqual(app.log.shown.map(({ uri }) => uri.path), ["/a b c d.md", "/Prompt.md"]);
});

test("closing the list does nothing", async (t) => {
  const app = await start(t, { answers: [(pick) => void queueMicrotask(pick.hide)] });
  await app.run("copy");
  assert.equal(app.log.clipboard, null);
});

test("signing in shows the code, opens the page and keeps the session", async (t) => {
  const app = await start(t, {
    signedIn: false,
    answers: ["Copy Code and Open Browser"],
    state: { tokenSteps: [{ status: 200, body: { status: "pending" } }, { status: 200, body: { status: "approved", session: session("a1", "r1") } }] },
  });
  await app.run("signIn");
  assert.match(app.log.messages[0].text, /BCDF-GHJK/);
  assert.equal(app.log.messages[0].modal, true);
  assert.deepEqual(app.log.opened, [`${app.stub.url}/cli`]);
  assert.equal(app.log.clipboard, "BCDF-GHJK");
  assert.equal(JSON.parse(readFileSync(app.file, "utf8")).access_token, "a1");
  assert.equal((await app.rows()).length, 2);
});

test("closing the code ends the sign-in, and no page opens", async (t) => {
  const app = await start(t, { signedIn: false, answers: [undefined], state: { tokenSteps: [{ status: 200, body: { status: "pending" } }] } });
  await app.run("signIn");
  assert.deepEqual(app.log.opened, []);
  assert.equal(existsSync(app.file), false);
  assert.equal(app.log.messages.length, 1);
});

test("an address from the server that leads elsewhere is not opened", async (t) => {
  const app = await start(t, { signedIn: false, answers: ["Copy Code and Open Browser"], state: { verificationUri: "https://evil.example/cli" } });
  await app.run("signIn");
  assert.deepEqual(app.log.opened, [`${app.stub.url}/cli`]);
});

test("signing out asks first, ends the session on the server and forgets the consent to send", async (t) => {
  const app = await start(t, { answers: [undefined, "Sign Out"] });
  app.memory.set("sendConfirmed", "x");
  await app.run("signOut");
  assert.equal(existsSync(app.file), true);
  await app.run("signOut");
  assert.equal(existsSync(app.file), false);
  assert.equal(app.stub.requests.at(-1).url, "/api/cli/logout");
  assert.equal(app.memory.get("sendConfirmed"), undefined);
});

test("a selection becomes a prompt: recipient first, then Finn's question, then the result", async (t) => {
  const editor = createEditor("// idea", { selected: " a small idea " });
  const app = await start(t, {
    editor,
    state: { chat: [turn(["**Who** reads\nit?"]), turn([FINISHED])] },
    answers: ["Send", "My boss", "Insert at Cursor"],
  });
  await app.run("create");
  const [ask] = app.log.messages;
  assert.equal(ask.modal, true);
  assert.match(ask.detail, /your own AI provider/);
  assert.match(ask.detail, /12 characters/);
  assert.equal(app.log.boxes[0].prompt, "Who reads it?");
  const [first, second] = app.chats();
  assert.deepEqual(first.body.messages, [{ role: "user", content: "a small idea" }]);
  assert.equal(second.body.messages.at(-1).content, "My boss");
  assert.equal(second.body.conversationId, "c0000000-0000-4000-8000-000000000001");
  assert.equal(app.log.shown[0].text, "You are an expert.");
  assert.equal(editor.text, "// ideaYou are an expert.");
  assert.ok(!JSON.stringify([...app.memory]).includes("beispiel.ch"), "the editor keeps the person's address");
});

test("nothing is sent before the yes, and the yes counts until the recipient changes", async (t) => {
  const app = await start(t, { answers: ["idea", undefined, "idea", "Send", undefined, "idea", undefined], state: { chat: [turn([FINISHED])] } });
  await app.run("create");
  assert.equal(app.chats().length, 0);
  await app.run("create");
  assert.equal(app.chats().length, 1);
  app.stub.state.me = { ...app.stub.state.me, hasOwnKey: false };
  await app.run("create");
  assert.match(app.log.messages.at(-1).detail, /the model this server uses/);
  assert.equal(app.chats().length, 1);
  app.stub.state.me = { ...app.stub.state.me, hasOwnKey: true };
  app.stub.state.chat = [turn([FINISHED])];
  app.answers.push("idea", undefined);
  await app.run("create");
  assert.equal(app.chats().length, 2);
});

test("a missing key or consent leads to the website, before anything is sent", async (t) => {
  for (const [me, page] of [[{ needsOwnKey: true }, "/settings"], [{ needsConsent: true }, "/chats/new"]]) {
    const app = await start(t, { answers: ["idea", "Open Page"], state: { me: { email: "a@example.com", ...me } } });
    await app.run("create");
    assert.deepEqual(app.log.opened, [`${app.stub.url}${page}`]);
    assert.equal(app.chats().length, 0);
  }
});

test("a selection that is too long is refused here and not cut", async (t) => {
  const app = await start(t, { editor: createEditor("", { selected: "x".repeat(8001) }) });
  await app.run("create");
  assert.equal(app.log.messages[0].text, "Too long: at most 8000 characters.");
  assert.equal(app.stub.requests.length, 0);
});

test("a cut prompt says so", async (t) => {
  const cut = { raw: [sse("meta", { conversationId: "c" }), sse("delta", { text: FINISHED }), sse("done", { conversationId: "c", truncated: true })] };
  const app = await start(t, { answers: ["idea", "Send", undefined], state: { chat: [cut] } });
  await app.run("create");
  assert.equal(app.log.messages.at(-1).level, "warning");
  assert.match(app.log.messages.at(-1).text, /incomplete/);
});

test("a broken answer is never offered as a prompt", async (t) => {
  const app = await start(t, { answers: ["idea", "Send"], state: { chat: [{ raw: [sse("meta", { conversationId: "c" }), sse("delta", { text: FINISHED })] }] } });
  await app.run("create");
  assert.match(app.log.messages.at(-1).text, /did not arrive in full/);
  assert.equal(app.log.shown.length, 0);
});

test("cancelling stops the request without an error", async (t) => {
  const app = await start(t, { answers: ["idea", "Send"], state: { chat: [{ raw: [sse("meta", { conversationId: "c" })], hang: true }] } });
  const running = app.run("create");
  while (app.chats().length === 0) await sleep(2);
  app.vscode.cancel();
  await running;
  assert.equal(app.log.messages.length, 1);
});

test("a session that ended elsewhere offers the sign-in", async (t) => {
  const app = await start(t, { answers: [undefined], state: { validTokens: new Set(), validRefresh: new Map() } });
  await app.run("insert", ROW);
  assert.match(app.log.messages[0].text, /no longer valid/);
  assert.deepEqual(app.log.messages[0].buttons, ["Sign in"]);
});

test("another server never gets the token of the first", async (t) => {
  const app = await start(t);
  const other = await startStub({ prompts: PROMPTS });
  t.after(other.close);
  app.setServer(other.url);
  assert.deepEqual(await app.rows(), []);
  assert.equal(other.requests.length, 0);
});

test("an address without https is refused", async (t) => {
  const app = await start(t, { serverUrl: "http://prompts.example.com" });
  assert.deepEqual(await app.rows(), []);
  assert.match(app.view().message, /must use https/);
});

test("the texts follow the language of the editor", async (t) => {
  const app = await start(t, { language: "de", state: { prompts: [] } });
  await app.rows();
  assert.equal(app.view().message, "Du hast noch keine gespeicherten Prompts.");
  assert.match(app.stub.requests[0].headers.cookie, /pp-locale=de/);
});
