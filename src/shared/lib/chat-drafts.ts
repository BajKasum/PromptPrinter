import "client-only";
import { MAX_USER_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { clearIdea } from "@/shared/lib/idea-handoff";

// Unsent chat text, kept in this browser only (localStorage, one entry per account, listed in cookie-inventory.ts). It lives in
// shared/ because the shell, the settings and the sign-in clear it when someone signs out. Never attachments, never sent, never
// logged. Every access may throw (private window, storage blocked or full): then the chat works without drafts.

export const MAX_DRAFTS = 20;
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const PREFIX = "pp-chat-drafts:";
const storageKey = (userId: string) => `${PREFIX}${userId}`;

type Draft = {
  text: string;
  /** When it was last written, in ms. */
  at: number;
  /** The project the chat belongs to, so that deleting the project finds it. */
  project?: string;
};
type Drafts = Record<string, Draft>;

/** Where a chat's draft lives: the chat's id, or the "new chat" of the account or of a project. */
export function draftSlot(chat: { conversationId?: string; projectId?: string }): string {
  if (chat.conversationId) return chat.conversationId;
  return chat.projectId ? `new:${chat.projectId}` : "new";
}

// After signing out a chat can still be on screen for a moment, or in another tab. Its delayed write must not bring a draft back, so
// writing stays off until the app is opened again with a session (claimDrafts).
let signedOut = false;

function isDraft(value: unknown): value is Draft {
  const d = value as Partial<Draft> | null;
  return typeof d === "object" && d !== null && typeof d.text === "string" && typeof d.at === "number";
}

/** The account's drafts that still count. Anything unreadable, expired or dated in the future is left out. */
function read(userId: string): Drafts {
  const raw = window.localStorage.getItem(storageKey(userId));
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null) return {};
  const now = Date.now();
  return Object.fromEntries(
    Object.entries(parsed).filter(([, d]) => isDraft(d) && d.at <= now && now - d.at < DRAFT_MAX_AGE_MS)
  );
}

function write(userId: string, drafts: Drafts) {
  const newest = Object.entries(drafts)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, MAX_DRAFTS);
  // An empty list is written, not removed: a removed entry tells other tabs that someone signed out (watchSignOut).
  window.localStorage.setItem(`pp-chat-drafts:${userId}`, JSON.stringify(Object.fromEntries(newest)));
}

function change(userId: string, edit: (drafts: Drafts) => void) {
  if (signedOut) return;
  try {
    const drafts = read(userId);
    const before = JSON.stringify(drafts);
    edit(drafts);
    if (JSON.stringify(drafts) !== before) write(userId, drafts);
  } catch {
    /* blocked or full: no draft */
  }
}

export function loadDraft(userId: string, slot: string): string | null {
  try {
    return read(userId)[slot]?.text ?? null;
  } catch {
    return null;
  }
}

/** Saves the text for this chat; an empty text removes the draft. */
export function saveDraft(userId: string, slot: string, text: string, projectId?: string) {
  change(userId, (drafts) => {
    const kept = text.slice(0, MAX_USER_MESSAGE_CHARS);
    if (!kept.trim()) delete drafts[slot];
    else if (drafts[slot]?.text !== kept) {
      drafts[slot] = { text: kept, at: Date.now(), ...(projectId ? { project: projectId } : {}) };
    }
  });
}

export function removeDraft(userId: string, slot: string) {
  change(userId, (drafts) => {
    delete drafts[slot];
  });
}

/** Deleting a project deletes its chats, so their drafts go too, and the one of its "new chat". */
export function removeProjectDrafts(userId: string, projectId: string) {
  change(userId, (drafts) => {
    for (const [slot, draft] of Object.entries(drafts)) if (draft.project === projectId) delete drafts[slot];
  });
}

function draftEntries(): string[] {
  const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i));
  return keys.filter((key): key is string => key !== null && key.startsWith(PREFIX));
}

/** The app is open with this account: other accounts' drafts and expired ones go, and writing is allowed again. */
export function claimDrafts(userId: string) {
  signedOut = false;
  try {
    for (const key of draftEntries()) if (key !== storageKey(userId)) window.localStorage.removeItem(key);
    if (window.localStorage.getItem(storageKey(userId)) !== null) write(userId, read(userId));
  } catch {
    /* blocked: nothing is stored either */
  }
}

/** Signing out: no draft stays in this browser, whichever account it belonged to, and no idea waiting for the chat. */
export function clearAllDrafts() {
  signedOut = true;
  clearIdea();
  try {
    for (const key of draftEntries()) window.localStorage.removeItem(key);
  } catch {
    /* blocked: nothing is stored either */
  }
}

/** Another tab signed out: this one must not write its open text back. Returns the cleanup. */
export function watchSignOut(): () => void {
  function onStorage(e: StorageEvent) {
    // key is null when the whole storage was cleared.
    if (e.newValue === null && (e.key === null || e.key.startsWith(PREFIX))) signedOut = true;
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
