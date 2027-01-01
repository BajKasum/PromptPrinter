import { createHash } from "node:crypto";
import { fetchAccount, recipientMessage, signOut } from "../../cli/src/account.mjs";
import { ApiError } from "../../cli/src/api.mjs";
import { createConversation, MAX_USER_MESSAGE_CHARS, runTurn } from "../../cli/src/chat.mjs";
import { ConfigError } from "../../cli/src/config.mjs";
import { describeError } from "../../cli/src/errors.mjs";
import { extractPrompt } from "../../cli/src/extract-prompt.mjs";
import { LOGIN_MESSAGES, runLogin } from "../../cli/src/login.mjs";
import { NotLoggedInError } from "../../cli/src/session.mjs";
import { sanitize } from "../../cli/src/text.mjs";
import { connect } from "./connection.mjs";
import { createDocuments, SCHEME } from "./documents.mjs";
import { languageOf, translator } from "./messages.mjs";
import { pickSaved } from "./pick.mjs";
import { createSavedView } from "./saved-view.mjs";

const SENT_KEY = "sendConfirmed";
const MAX_QUERY_CHARS = 200;
// Editors that never take an insertion: the prompts of this extension and the output panel, which counts as an editor too.
const NOT_A_TARGET = new Set([SCHEME, "output"]);

/** The extension without `import "vscode"`: `vscode` and `options` (tests) come from outside. */
export function createApp(vscode, context, options = {}) {
  const { window, commands, workspace, env } = vscode;
  const lang = languageOf(env.language);
  const t = translator(lang);
  const version = context.extension.packageJSON.version;
  let connection;
  let signingIn;
  let lastEditor = window.activeTextEditor;

  function connected() {
    connection ??= connect({
      serverSetting: workspace.getConfiguration("promptprinter").get("serverUrl"),
      lang,
      version,
      env: options.env,
      fetch: options.fetch,
    });
    return connection;
  }

  /** What to tell the person, and the page that helps, if there is one. */
  function describe(err) {
    if (err instanceof ConfigError) return { text: t("badServer") };
    let url;
    const text = describeError(err, {
      server: connected().server,
      t: (key, vars) => {
        url = vars?.url;
        return t(key, vars);
      },
    });
    return { text, url };
  }

  async function report(err) {
    const { text, url } = describe(err);
    const signedOut = err instanceof NotLoggedInError || (err instanceof ApiError && err.status === 401);
    const action = signedOut ? t("signIn") : url && t("openPage");
    const choice = await window.showErrorMessage(text, ...(action ? [action] : []));
    if (!choice) return;
    if (signedOut) await signIn();
    else await env.openExternal(vscode.Uri.parse(url));
  }

  // The server's text is foreign: control characters and direction marks go before it reaches a list or a document.
  const clean = (value) => sanitize(String(value ?? ""));

  async function loadSaved({ query, limit }) {
    const { auth, api } = connected();
    const body = await auth.withToken((token) => api.savedPrompts(token, { query: query.slice(0, MAX_QUERY_CHARS), limit }));
    return (Array.isArray(body?.prompts) ? body.prompts : [])
      .filter((prompt) => typeof prompt?.id === "string")
      .map((prompt) => ({
        id: prompt.id,
        title: clean(prompt.title).replace(/\s+/g, " ").trim(),
        createdAt: clean(prompt.createdAt),
        preview: clean(prompt.preview),
      }));
  }

  async function fetchSaved(id) {
    const { auth, api } = connected();
    return clean((await auth.withToken((token) => api.savedPrompt(token, id)))?.content);
  }

  const documents = createDocuments(vscode, {
    fetchSaved,
    goneText: () => t("gone"),
    failureText: (err) => describe(err).text,
  });
  const view = createSavedView(vscode, {
    load: loadSaved,
    isSignedIn: async () => (await connected().store.load()) !== null,
    describe,
    t,
  });

  /** Returns whether someone is signed in now. A second call while the first is open waits for that one. */
  function signIn() {
    signingIn ??= askToSignIn().finally(() => (signingIn = undefined));
    return signingIn;
  }

  async function askToSignIn() {
    const { api, store } = connected();
    const controller = new AbortController();
    let code = "";
    async function openSignInPage(address) {
      const choice = await window.showInformationMessage(
        t("signInTitle", { code }),
        { modal: true, detail: t("signInDetail", { address }) },
        t("copyAndOpen")
      );
      if (!choice) return controller.abort();
      await env.clipboard.writeText(code);
      await env.openExternal(vscode.Uri.parse(address));
    }

    const outcome = await window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: t("signInProgress"), cancellable: true },
      (progress, cancel) => {
        cancel.onCancellationRequested(() => controller.abort());
        return runLogin({
          api,
          store,
          signal: controller.signal,
          print: {
            step(key, vars) {
              if (key !== "loginCode") return;
              code = vars.code;
              progress.report({ message: t("signInCode", { code }) });
            },
          },
          // `runLogin` doesn't wait for this: it polls while the code is still on the screen.
          open: (address) => openSignInPage(address).catch(report),
          ...options.login,
        });
      }
    );
    if (outcome === "done") window.showInformationMessage(t("loginDone"));
    else if (outcome !== "cancelled") window.showErrorMessage(t(LOGIN_MESSAGES[outcome]));
    view.refresh();
    return outcome === "done";
  }

  async function signedIn() {
    if (await connected().store.load()) return true;
    const choice = await window.showInformationMessage(t("signInFirst"), t("signIn"));
    return choice ? signIn() : false;
  }

  async function signOutHere() {
    const choice = await window.showWarningMessage(t("signOutTitle"), { modal: true, detail: t("signOutDetail") }, t("signOut"));
    if (!choice) return;
    const result = await signOut(connected());
    await context.globalState.update(SENT_KEY, undefined);
    view.search("");
    if (result === "local") window.showWarningMessage(t("signedOutLocal"));
  }

  /** The editor an insertion goes to: the active one, or the last one still on screen while one of our tabs has the focus. */
  function target() {
    const active = window.activeTextEditor;
    if (active && !NOT_A_TARGET.has(active.document.uri.scheme)) return active;
    return window.visibleTextEditors.find((editor) => editor === lastEditor);
  }

  async function copy(text) {
    await env.clipboard.writeText(text);
    window.setStatusBarMessage(t("copied"), 3000);
  }

  /** As plain text at the cursor. A selection stays, and `$` or `{` in a prompt never work like a snippet. */
  async function insert(text) {
    const editor = target();
    const done = editor ? await editor.edit((edit) => edit.insert(editor.selection.active, text)) : false;
    if (done) return;
    const choice = await window.showWarningMessage(t(editor ? "readOnly" : "noEditor"), t("copy"));
    if (choice) await copy(text);
  }

  /** The prompt a command is about: a row of the list, one of our tabs, or a choice. `null` when nobody chose. */
  async function promptFor(from) {
    if (from instanceof vscode.Uri) {
      const text = await documents.textOf(from);
      if (text === null) window.showInformationMessage(t("gone"));
      return text;
    }
    const saved = from?.id ? from : await choose();
    return saved ? fetchSaved(saved.id) : null;
  }

  async function choose() {
    return (await signedIn()) ? pickSaved(vscode, { load: loadSaved, describe, t, debounceMs: options.debounceMs }) : undefined;
  }

  async function show(address, { beside = false } = {}) {
    const document = await workspace.openTextDocument(address);
    await window.showTextDocument(document, { preview: true, preserveFocus: true, ...(beside ? { viewColumn: vscode.ViewColumn.Beside } : {}) });
  }

  async function useSaved(from, use) {
    const text = await promptFor(from);
    if (text !== null) await use(text);
  }

  async function showSaved(from) {
    const saved = from?.id ? from : await choose();
    if (saved) await show(documents.savedUri(saved));
  }

  async function search() {
    const value = await window.showInputBox({ prompt: t("searchPrompt"), value: view.query });
    if (value !== undefined) view.search(value.trim());
  }

  const askFor = (box) =>
    window.showInputBox({
      ignoreFocusOut: true,
      validateInput: (value) => (value.trim().length > MAX_USER_MESSAGE_CHARS ? t("tooLong", { max: MAX_USER_MESSAGE_CHARS }) : null),
      ...box,
    });

  /**
   * Names the recipient before the first text leaves, and again when the recipient or the account changes. Also the place for what would
   * refuse the turn anyway: a missing key or consent, both given in the browser only.
   */
  async function maySend(text) {
    const { server, auth, api } = connected();
    const me = (await fetchAccount({ auth, api })) ?? {};
    const refusal = me.needsOwnKey ? "byokRequired" : me.needsConsent ? "consentRequired" : null;
    if (refusal) {
      await report(new ApiError(403, { kind: refusal }));
      return false;
    }
    const recipient = recipientMessage(me, server);
    // As a checksum: the editor's storage has no need for the person's address.
    const confirmed = createHash("sha256").update(JSON.stringify([server, recipient, me.email ?? null])).digest("hex");
    if (context.globalState.get(SENT_KEY) === confirmed) return true;
    const choice = await window.showInformationMessage(
      t("sendTitle"),
      { modal: true, detail: `${t(recipient, { server })}\n\n${t("sendDetail", { length: text.length })}` },
      t("send")
    );
    if (!choice) return false;
    await context.globalState.update(SENT_KEY, confirmed);
    return true;
  }

  function turn(conversation, text) {
    return window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: t("working"), cancellable: true },
      (_progress, cancel) => {
        const controller = new AbortController();
        cancel.onCancellationRequested(() => controller.abort());
        return runTurn({ ...connected(), conversation, text, signal: controller.signal });
      }
    );
  }

  async function create() {
    const editor = window.activeTextEditor;
    const selected = editor ? editor.document.getText(editor.selection).trim() : "";
    if (selected.length > MAX_USER_MESSAGE_CHARS) {
      window.showErrorMessage(t("tooLong", { max: MAX_USER_MESSAGE_CHARS }));
      return;
    }
    if (!(await signedIn())) return;
    const idea = selected || (await askFor({ title: t("ideaTitle"), prompt: t("ideaPrompt") }))?.trim();
    if (!idea || !(await maySend(idea))) return;

    const conversation = createConversation();
    for (let text = idea; text; ) {
      const result = await turn(conversation, text);
      if (result.kind === "stopped") return;
      if (result.kind !== "done") {
        window.showErrorMessage(result.kind === "error" ? t("generic", { detail: result.detail }) : t("dropped"));
        return;
      }
      if (result.persistError) window.showWarningMessage(t("notStored"));
      const prompt = extractPrompt(result.text);
      if (prompt) return offer(prompt, idea, result.truncated);
      if (!result.text.trim()) {
        window.showErrorMessage(t("dropped"));
        return;
      }
      // An input box shows one paragraph of plain text.
      const question = result.text.replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
      text = (await askFor({ title: t("questionTitle"), prompt: question }))?.trim();
    }
  }

  async function offer(prompt, idea, truncated) {
    await show(documents.createdUri(idea, prompt), { beside: true });
    const tell = truncated ? window.showWarningMessage : window.showInformationMessage;
    const choice = await tell(t(truncated ? "promptCut" : "promptReady"), t("insert"), t("copy"));
    if (choice === t("insert")) await insert(prompt);
    else if (choice === t("copy")) await copy(prompt);
  }

  const handlers = {
    signIn,
    signOut: signOutHere,
    refresh: view.refresh,
    search,
    create,
    show: showSaved,
    insert: (from) => useSaved(from, insert),
    copy: (from) => useSaved(from, copy),
  };

  return {
    register() {
      for (const [name, run] of Object.entries(handlers)) {
        const command = async (from) => {
          try {
            await run(from);
          } catch (err) {
            await report(err);
          }
        };
        context.subscriptions.push(commands.registerCommand(`promptprinter.${name}`, command));
      }
      context.subscriptions.push(
        view.create(),
        workspace.registerTextDocumentContentProvider(SCHEME, documents),
        window.onDidChangeActiveTextEditor((editor) => {
          if (editor && !NOT_A_TARGET.has(editor.document.uri.scheme)) lastEditor = editor;
        }),
        workspace.onDidChangeConfiguration((event) => {
          if (!event.affectsConfiguration("promptprinter.serverUrl")) return;
          connection = undefined;
          view.refresh();
        })
      );
    },
  };
}
