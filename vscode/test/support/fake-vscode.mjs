// The part of the `vscode` API the extension uses, in memory. test/host/ runs the same extension inside a real editor.
// `answers` are the person's: each message, input box or quick pick takes the next one and fails the test if there is none.
class Uri {
  static parse(value) {
    const url = new URL(value);
    return Object.assign(new Uri(), { scheme: url.protocol.slice(0, -1), path: url.pathname, query: url.search.slice(1), href: url.href });
  }
  static from({ scheme, path, query }) {
    return Object.assign(new Uri(), { scheme, path, query, href: `${scheme}:${path}?${query}` });
  }
  toString() {
    return this.href;
  }
}

class EventEmitter {
  #listeners = new Set();
  event = (listener) => {
    this.#listeners.add(listener);
    return { dispose: () => this.#listeners.delete(listener) };
  };
  fire = (value) => this.#listeners.forEach((listener) => listener(value));
}

export function createEditor(text, { scheme = "file", selected = "", writable = true } = {}) {
  const editor = {
    text,
    document: { uri: Uri.from({ scheme, path: "/file.ts", query: "" }), getText: () => selected },
    selection: { active: text.length },
    async edit(change) {
      if (!writable) return false;
      change({ insert: (at, value) => (editor.text = editor.text.slice(0, at) + value + editor.text.slice(at)) });
      return true;
    },
  };
  return editor;
}

export function createVscode({ language = "en", serverUrl, editor, answers = [] } = {}) {
  const log = { messages: [], boxes: [], opened: [], shown: [], context: {}, progress: [], clipboard: null };
  const handlers = new Map();
  const editorChanged = new EventEmitter();
  const configurationChanged = new EventEmitter();
  const settings = { serverUrl };
  let content;
  let treeView;

  const answer = (what) => {
    if (answers.length === 0) throw new Error(`nobody answers: ${what}`);
    const next = answers.shift();
    return typeof next === "function" ? next(what) : next;
  };
  const message = (level) => async (text, ...rest) => {
    const options = typeof rest[0] === "object" ? rest.shift() : {};
    log.messages.push({ level, text, ...options, buttons: rest });
    if (rest.length === 0) return undefined;
    const chosen = await answer(text);
    if (chosen !== undefined && !rest.includes(chosen)) throw new Error(`"${chosen}" isn't a button of "${text}": ${rest.join(", ")}`);
    return chosen;
  };

  const vscode = {
    Uri,
    EventEmitter,
    ThemeIcon: class {
      constructor(id) {
        this.id = id;
      }
    },
    TreeItem: class {
      constructor(label) {
        this.label = label;
      }
    },
    ProgressLocation: { Notification: 15 },
    ViewColumn: { Beside: -2 },
    env: {
      language,
      clipboard: { writeText: async (text) => void (log.clipboard = text) },
      openExternal: async (uri) => void log.opened.push(uri.toString()),
    },
    commands: {
      registerCommand: (name, run) => (handlers.set(name, run), { dispose() {} }),
      executeCommand: async (name, key, value) => {
        if (name !== "setContext") throw new Error(`unexpected command ${name}`);
        log.context[key] = value;
      },
    },
    workspace: {
      getConfiguration: () => ({ get: (key) => settings[key] }),
      registerTextDocumentContentProvider: (scheme, provider) => ((content = provider), { dispose() {} }),
      onDidChangeConfiguration: configurationChanged.event,
      openTextDocument: async (uri) => ({ uri, text: await content.provideTextDocumentContent(uri) }),
    },
    window: {
      activeTextEditor: editor,
      visibleTextEditors: editor ? [editor] : [],
      onDidChangeActiveTextEditor: editorChanged.event,
      showInformationMessage: message("info"),
      showWarningMessage: message("warning"),
      showErrorMessage: message("error"),
      setStatusBarMessage: (text) => void log.messages.push({ level: "status", text }),
      showInputBox: async (options) => {
        log.boxes.push(options);
        return answer(options.prompt);
      },
      showTextDocument: async (document, options) => void log.shown.push({ ...document, options }),
      withProgress: async (options, task) => {
        const cancelled = new EventEmitter();
        vscode.cancel = () => cancelled.fire();
        return task({ report: ({ message }) => log.progress.push(message) }, { onCancellationRequested: cancelled.event });
      },
      createTreeView: (id, { treeDataProvider }) => (treeView = { id, provider: treeDataProvider, dispose() {} }),
      createQuickPick: () => {
        const events = { value: new EventEmitter(), accept: new EventEmitter(), hide: new EventEmitter() };
        const pick = {
          items: [],
          selectedItems: [],
          onDidChangeValue: events.value.event,
          onDidAccept: events.accept.event,
          onDidHide: events.hide.event,
          show: () => void Promise.resolve(answer(pick)).catch(() => {}),
          hide: () => events.hide.fire(),
          dispose: () => (pick.disposed = true),
          type: (value) => events.value.fire(value),
          accept: (item) => ((pick.selectedItems = [item]), events.accept.fire()),
        };
        return pick;
      },
    },
  };

  return {
    vscode,
    log,
    answers,
    run: (name, from) => handlers.get(`promptprinter.${name}`)(from),
    commands: () => [...handlers.keys()],
    view: () => treeView,
    rows: () => treeView.provider.getChildren(),
    focus(next) {
      vscode.window.activeTextEditor = next;
      editorChanged.fire(next);
    },
    setServer(value) {
      settings.serverUrl = value;
      configurationChanged.fire({ affectsConfiguration: (key) => key === "promptprinter.serverUrl" });
    },
  };
}
