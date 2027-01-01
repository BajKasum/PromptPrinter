// The address that opens a new chat with a text as its idea. The app reads the fragment (src/shared/lib/idea-handoff.ts), fills the
// input and never sends by itself. A fragment, because browsers don't send it to the server.
export const NEW_CHAT = "https://promptprinter.app/chats/new";

/** Above the app's own limit (8,000 characters) on purpose: the app then cuts and marks the cut. This only keeps the address from growing without end. */
export const MAX_CHARS = 10_000;

export function ideaUrl(selection) {
  const text = (selection ?? "").trim().slice(0, MAX_CHARS).replace(/[\ud800-\udbff]$/, "");
  // Half a surrogate pair would make encodeURIComponent throw.
  return text ? `${NEW_CHAT}#idea=${encodeURIComponent(text.toWellFormed())}` : NEW_CHAT;
}
