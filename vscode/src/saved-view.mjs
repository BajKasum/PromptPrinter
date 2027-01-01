const LIST_LIMIT = 50;

/** The list in the side bar. Loads when the editor asks for it, that is when the view is visible. */
export function createSavedView(vscode, { load, isSignedIn, describe, t }) {
  const changed = new vscode.EventEmitter();
  let view;
  let query = "";

  const provider = {
    onDidChangeTreeData: changed.event,
    getTreeItem(prompt) {
      const item = new vscode.TreeItem(prompt.title || t("untitled"));
      item.id = prompt.id;
      item.description = prompt.createdAt.slice(0, 10);
      // Plain text and never Markdown: a prompt may contain links and commands.
      item.tooltip = prompt.preview;
      item.iconPath = new vscode.ThemeIcon("note");
      item.command = { command: "promptprinter.show", title: "", arguments: [prompt] };
      return item;
    },
    async getChildren(parent) {
      if (parent) return [];
      view.message = undefined;
      view.description = undefined;
      try {
        const signedIn = await isSignedIn();
        await vscode.commands.executeCommand("setContext", "promptprinter.signedIn", signedIn);
        if (!signedIn) return [];
        if (query) view.description = t("searchFor", { query });
        const prompts = await load({ query, limit: LIST_LIMIT });
        if (prompts.length === 0) view.message = t(query ? "nothingFound" : "nothingSaved");
        else if (prompts.length === LIST_LIMIT) view.message = t("firstOnly", { count: LIST_LIMIT });
        return prompts;
      } catch (err) {
        view.message = describe(err).text;
        return [];
      }
    },
  };

  return {
    provider,
    create() {
      view = vscode.window.createTreeView("promptprinter.saved", { treeDataProvider: provider });
      return view;
    },
    get query() {
      return query;
    },
    search(value) {
      query = value;
      changed.fire();
    },
    refresh: () => changed.fire(),
  };
}
