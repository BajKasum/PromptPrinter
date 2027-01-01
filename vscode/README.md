# PromptPrinter for VS Code

Your saved prompts from [promptprinter.app](https://promptprinter.app) in the editor, and a finished prompt from a rough idea without
leaving it.

- **Saved prompts in the side bar.** Newest first, with a search through title and text. Click one to read it, insert it at the cursor or
  copy it.
- **Idea or selection into a prompt.** Select a rough idea and choose **Turn Idea or Selection into a Prompt** in the right-click menu, or
  run it from the command palette and type the idea. Finn, PromptPrinter's assistant, may ask a short question back. The finished prompt
  opens in a tab beside your file, ready to insert or copy.

Inserting never replaces a selection, and `$` or `{` in a prompt stay as they are.

You need a PromptPrinter account (free) and VS Code 1.101 or newer, or an editor built on it.

## Signing in

Choose **Sign in** in the side bar. The extension shows a code, you enter it on the website and confirm there. It never asks for a password
or an AI key; a key of your own is added on the website.

The sign-in is the same as in the [terminal app](https://www.npmjs.com/package/promptprinter): signed in there, you are signed in here (refresh
the list if it is open), and signing out counts for both. It ends after 30 days at the latest. You see and end it in the settings on the website, under the name of your
computer.

## Privacy: what goes where

- The extension talks to the PromptPrinter server only. It measures nothing and reads nothing from your project but the text you selected,
  when you run the command.
- **An idea or a selection goes to the PromptPrinter server and from there to an AI provider**: your own, if you added a key on the website,
  otherwise the one of the server. Before the first text leaves, the extension names the recipient and asks. It asks again when the
  recipient or the account changes.
- The conversation is saved in your PromptPrinter chats, as if you had typed it there.
- At sign-in the server learns the name of your computer, so that you recognise the session, and the address it comes from.
- On your computer it stores the sign-in (`session.json` in the folder of the terminal app, readable by your user only) and that you agreed
  to send. Saved prompts are loaded when needed and not stored.
- Everything else is in the [privacy policy](https://promptprinter.app/privacy).

## Your own installation

If you run PromptPrinter yourself, set `promptprinter.serverUrl` to its address, for example `https://prompts.example.com`. Plain `http`
works for an address on your own computer only. A project can't change this setting.

## Or without the extension

VS Code can use MCP servers in its AI chat, and PromptPrinter has one that lists your saved prompts and creates new ones:
[promptprinter.app/mcp](https://promptprinter.app/mcp). We haven't tried the two together. The extension adds the list in the side bar and
inserting at the cursor, and needs no AI chat in the editor.

## Languages

English, German, French, Italian and Spanish, after the language of the editor. French, Italian and Spanish were not checked by native
speakers.

## Installing it

**It is in no marketplace yet.** Until then you build it, with Node 24:

```bash
git clone https://github.com/BajKasum/PromptPrinter.git
cd PromptPrinter/vscode
npm run build
code --install-extension dist/promptprinter-0.1.0.vsix
```

## Development

```bash
npm test            # node:test, no installation needed
npm run mutation    # breaks each barrier once, a test has to notice
```

Sign-in, session, requests and the answer stream are the modules of the terminal app in
[`cli/src`](https://github.com/BajKasum/PromptPrinter/tree/main/cli/src). The build copies those it needs into the package, so they exist once
in the repository. In CI the built package also runs inside a real VS Code, in the oldest version it supports
([`test/host`](https://github.com/BajKasum/PromptPrinter/tree/main/vscode/test/host)).

| File | Contents |
|---|---|
| `src/extension.mjs` | entry, the only file that loads `vscode` |
| `src/app.mjs` | commands, sign-in, creating and inserting |
| `src/saved-view.mjs`, `src/pick.mjs` | side bar and the list to choose from |
| `src/documents.mjs` | prompts as read-only tabs |
| `src/connection.mjs` | server address and the terminal app's modules |
| `src/messages.mjs`, `package.nls*.json` | texts |
| `scripts/build.mjs` | package for the marketplaces |

## Publishing (maintainer only)

Nothing here publishes by itself. Before the first upload, the privacy policy has to mention the extension.

1. Raise `version` in `package.json` and in the installation command above, then run `npm test`, `npm run mutation` and `npm run build`.
2. **VS Code Marketplace:** create the publisher `promptprinter` once in the
   [management page](https://marketplace.visualstudio.com/manage), then upload `dist/promptprinter-<version>.vsix` there.
3. **Open VSX** (used by other editors built on VS Code): sign in on [open-vsx.org](https://open-vsx.org), accept the publisher agreement,
   create the namespace `promptprinter` once, then `npx ovsx publish dist/promptprinter-<version>.vsix` with an access token from there.
4. Update "Installing it" above and the main README.

## Licence

The code is under the [MIT License](https://github.com/BajKasum/PromptPrinter/blob/main/LICENSE). The name PromptPrinter and the icon are not
covered, see the [main README](https://github.com/BajKasum/PromptPrinter#license).
