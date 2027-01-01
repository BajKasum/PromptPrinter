import "client-only";
import { MAX_USER_MESSAGE_CHARS } from "@/shared/lib/chat-limits";

// A text from outside for a new chat: `/chats/new#idea=<percent-encoded text>`, opened by the browser extension (extension/). It only
// ever fills the input. A fragment, because browsers never send it to a server: it is in no request, no log and no `next` parameter.
// On a redirect the browser carries it along, so a signed-out visitor arrives with it on the sign-in page. There it moves to
// sessionStorage (this tab only, listed in cookie-inventory.ts), which also survives the way through Google or GitHub.

const HASH_PREFIX = "#idea=";
const STORAGE_KEY = "pp-idea";
export const IDEA_MAX_AGE_MS = 60 * 60 * 1000;
/** Ends a text that was too long, so the missing rest is visible in the input. */
export const CUT_MARK = " […]";

// Characters nobody sees: controls except tab and line break, bidi controls, and Unicode tags. A link could hide instructions in them
// that the person wouldn't notice before sending.
const INVISIBLE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|[\u{e0000}-\u{e007f}]/gu;

/** The idea as it may go into the input, or null when nothing readable is left. */
function cleanIdea(raw: string): string | null {
  const text = raw.replace(/\r\n?/g, "\n").replace(INVISIBLE, "").trim();
  if (!text) return null;
  if (text.length <= MAX_USER_MESSAGE_CHARS) return text;
  // Not through the middle of a surrogate pair.
  const cut = text.slice(0, MAX_USER_MESSAGE_CHARS - CUT_MARK.length).replace(/[\ud800-\udbff]$/, "");
  return cut + CUT_MARK;
}

/** The idea in a fragment. Broken encoding counts as no idea. */
export function ideaFromHash(hash: string): string | null {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  try {
    return cleanIdea(decodeURIComponent(hash.slice(HASH_PREFIX.length)));
  } catch {
    return null;
  }
}

/** Reads the idea from the address and takes it out of there, readable or not. */
function ideaFromAddress(): string | null {
  const { hash } = window.location;
  if (!hash.startsWith(HASH_PREFIX)) return null;
  // Only after the commit: before its own effects ran, the router doesn't learn of the new address and would put the old one back.
  setTimeout(() => {
    if (window.location.hash === hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  });
  return ideaFromHash(hash);
}

export function clearIdea() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* blocked: nothing is stored either */
  }
}

/** On the sign-in pages: keeps the idea of the address in this tab until the chat opens. */
export function keepIdea() {
  const text = ideaFromAddress();
  if (!text) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ text, at: Date.now() }));
  } catch {
    /* blocked or full: the idea is lost at sign-in */
  }
}

function storedIdea(): string | null {
  try {
    const { text, at } = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "{}") as { text?: unknown; at?: unknown };
    if (typeof text !== "string" || typeof at !== "number") return null;
    const age = Date.now() - at;
    return age >= 0 && age < IDEA_MAX_AGE_MS ? cleanIdea(text) : null;
  } catch {
    return null;
  }
}

/** In the new chat: the idea of the address, otherwise the one kept at sign-in. Afterwards it is in neither place. */
export function takeIdea(): string | null {
  const idea = ideaFromAddress() ?? storedIdea();
  clearIdea();
  return idea;
}
