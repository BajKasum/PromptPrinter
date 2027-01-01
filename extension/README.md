# PromptPrinter browser extension

Select text on any web page, right-click, choose **Make a prompt with PromptPrinter**: a new tab opens a new chat on
[promptprinter.app](https://promptprinter.app) with the selection in the input box. It is never sent by itself; you read it, change it
and send it yourself. If you aren't signed in, the sign-in page comes first and the text waits in that tab.

One code base for Chrome (121 or newer, also other Chromium browsers) and Firefox on the desktop (140 or newer), Manifest V3, no
dependencies. Firefox for Android has no context menu for extensions.

**It is in no store yet.** Until then you load it by hand.

## Load it by hand

You need Node 24 to build it:

```bash
cd extension
npm run build
```

This writes `dist/chrome/` and `dist/firefox/`, and a ZIP of each.

- **Chrome:** open `chrome://extensions`, switch on "Developer mode", choose "Load unpacked" and pick `dist/chrome`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick `dist/firefox/manifest.json`.
  Firefox removes it when it closes; a permanent installation needs Mozilla's signature.

To use it with your own installation of PromptPrinter, change `NEW_CHAT` in [`src/idea-url.js`](src/idea-url.js) before you build.

## Permissions

| Permission | Why |
|---|---|
| `contextMenus` | adds the one entry to the right-click menu, shown only when text is selected |

That is all. No access to websites, no script inside pages, no `activeTab`, no `tabs`, no storage. The browser hands over the
selected text at the click, and only then. [`test/manifest.test.mjs`](test/manifest.test.mjs) fails if anything is added.

## Privacy: what goes where

- The extension makes no request of its own, stores nothing and measures nothing. All it does is open an address.
- The text stands in the fragment of that address (`/chats/new#idea=…`). Browsers don't send the fragment to the server, so it is in no
  server log. The app puts it into the input box and takes it out of the address.
- **Your browser may keep the opened address, text included, in its history**, and sync it if you have that switched on.
- If you have to sign in first, the text waits in the storage of that tab, for at most an hour.
- As soon as the text is in the input box it is treated like text you typed there: the browser keeps it as a draft, and it goes to
  PromptPrinter and the AI provider once you send it.
- A selection from a private window opens in that private window (if you allowed the extension there).

## Limits

- The app takes 8,000 characters and marks a cut with "[…]". The extension cuts at 10,000, so that the address doesn't grow without end.
- The browser decides what the selected text looks like. Line breaks can get lost.

## Development

```bash
npm test            # node:test, no installation needed
npm run mutation    # breaks each barrier once, a test has to notice
```

| File | Contents |
|---|---|
| `src/manifest.json` | one manifest for both browsers; the build removes the keys of the other one |
| `src/background.js` | menu entry and click |
| `src/idea-url.js` | builds the address; what the app does with it is in [`src/shared/lib/idea-handoff.ts`](../src/shared/lib/idea-handoff.ts) |
| `src/_locales/` | texts in English, German, French, Italian and Spanish; the last three were not checked by native speakers |

[`tests/guards/extension-contract.test.ts`](../tests/guards/extension-contract.test.ts) checks that the app understands the address.

## Publishing (maintainer only)

Nothing here publishes by itself. Before the first upload, the privacy policy has to mention the extension and the tab storage.

1. Raise `version` in `package.json` and `src/manifest.json` (a test keeps them equal), then run `npm test` and `npm run build`.
2. **Chrome Web Store:** in the [developer dashboard](https://chrome.google.com/webstore/devconsole) (one-time registration fee), upload
   `dist/promptprinter-chrome-<version>.zip`. Purpose: "Opens the selected text as an idea in a new PromptPrinter chat." Reason for
   `contextMenus`: the single menu entry. Remote code: none. Data use: website content, only on the user's click.
3. **Firefox Add-ons:** in the [developer hub](https://addons.mozilla.org/developers/), upload
   `dist/promptprinter-firefox-<version>.zip`, desktop only. The manifest already declares `websiteContent`, so Firefox names it at
   installation. The id `extension@promptprinter.app` is fixed with the first upload.
4. Both stores ask for screenshots and the address of the privacy policy.

## Licence

The code is under the [MIT License](LICENSE). The name PromptPrinter and the icons are not covered, see the
[main README](../README.md#license).
