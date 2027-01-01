export const SCHEME = "promptprinter";

const MAX_NAME_CHARS = 60;

/** A tab name from a title: nothing that reads as a path. */
function tabName(title) {
  const name = title.replace(/[\\/:*?"<>|\s]+/g, " ").trim().slice(0, MAX_NAME_CHARS).trim();
  return name.replace(/^[.\s]+/, "") || "Prompt";
}

/**
 * Prompts as read-only tabs. A saved prompt carries its id in the address, so the editor can fetch it again after a restart. A new one
 * exists in memory only and is gone then; the chat it came from stays in the account.
 */
export function createDocuments(vscode, { fetchSaved, goneText, failureText }) {
  const contents = new Map();
  let created = 0;

  /** The prompt behind an address, `null` if it was a new one from before a restart. */
  async function textOf(address) {
    const id = /^id=(.+)$/.exec(address.query)?.[1];
    return id ? fetchSaved(id) : (contents.get(address.toString()) ?? null);
  }

  const uri = (title, query) => vscode.Uri.from({ scheme: SCHEME, path: `/${tabName(title)}.md`, query });

  return {
    savedUri: ({ id, title }) => uri(title, `id=${id}`),
    createdUri(title, text) {
      const address = uri(title, `new=${++created}`);
      contents.set(address.toString(), text);
      return address;
    },
    textOf,
    // A tab has no place for an error message, so the reason stands in the tab. `textOf` throws instead: an error is never inserted.
    provideTextDocumentContent: async (address) => {
      try {
        return (await textOf(address)) ?? goneText();
      } catch (err) {
        return failureText(err);
      }
    },
  };
}
