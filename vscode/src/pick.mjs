const DEBOUNCE_MS = 250;
const LIST_LIMIT = 50;

/** Chooses a saved prompt from a list that searches on the server, in title and text. `undefined` when the person closes it. */
export function pickSaved(vscode, { load, describe, t, debounceMs = DEBOUNCE_MS }) {
  return new Promise((resolve) => {
    const pick = vscode.window.createQuickPick();
    let latest = 0;
    let timer;

    async function update(query) {
      const mine = ++latest;
      pick.busy = true;
      let items;
      try {
        const prompts = await load({ query, limit: LIST_LIMIT });
        // `alwaysShow`: the server has searched the whole text, the editor would filter by title again.
        items = prompts.map((prompt) => ({
          label: prompt.title || t("untitled"),
          description: prompt.createdAt.slice(0, 10),
          detail: prompt.preview.replace(/\s+/g, " "),
          alwaysShow: true,
          prompt,
        }));
        if (items.length === 0) items = [{ label: t(query ? "nothingFound" : "nothingSaved"), alwaysShow: true }];
      } catch (err) {
        items = [{ label: describe(err).text, alwaysShow: true }];
      }
      if (mine !== latest) return; // a newer search is on its way
      pick.items = items;
      pick.busy = false;
    }

    pick.placeholder = t("pickPlaceholder");
    pick.onDidChangeValue((value) => {
      clearTimeout(timer);
      timer = setTimeout(() => update(value.trim()), debounceMs);
    });
    pick.onDidAccept(() => {
      const prompt = pick.selectedItems[0]?.prompt;
      if (!prompt) return;
      resolve(prompt);
      pick.hide();
    });
    pick.onDidHide(() => {
      clearTimeout(timer);
      latest = Infinity;
      resolve(undefined);
      pick.dispose();
    });
    pick.show();
    update("");
  });
}
