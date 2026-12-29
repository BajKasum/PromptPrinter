import "client-only";
import { clearAllDrafts } from "@/shared/lib/chat-drafts";
import { createClient } from "@/shared/supabase/client";

/** `everywhere`: the server ended every session. `here`: only this browser is signed out. `failed`: the session is still here. */
export type SignOutResult = "everywhere" | "here" | "failed";

// How long the server may take to confirm. A connection that hangs must not keep the session in the browser.
const EVERYWHERE_LIMIT_MS = 8_000;
const HERE_LIMIT_MS = 3_000;

// The session cookie of @supabase/ssr, split into `.0`, `.1` … when it is large. Not the PKCE cookie `…-auth-token-code-verifier`.
const SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

function sessionCookies(): string[] {
  return document.cookie
    .split("; ")
    .map((cookie) => cookie.split("=")[0])
    .filter((name) => SESSION_COOKIE.test(name));
}

/**
 * Leaves no session in this browser and then removes the unsent drafts. The library alone is not enough: with an expired access
 * token it first refreshes, and as long as that request hangs it keeps the session. `false`: the cookie is still there.
 */
function dropSession(): boolean {
  for (const name of sessionCookies()) document.cookie = `${name}=; path=/; max-age=0`;
  if (sessionCookies().length > 0) return false;
  clearAllDrafts();
  return true;
}

/** Did the server confirm? `signOut()` reports a failure as a resolved `{ error }`, it only throws in exceptional cases. */
async function confirmed(scope: "global" | "local", limitMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), limitMs);
  });
  const answer = async () => !(await createClient().auth.signOut({ scope })).error;
  try {
    return await Promise.race([answer(), tooLate]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Ends only this browser's session, also without the server. Never throws; `false`: still signed in, the drafts stay. */
export async function signOutHere(): Promise<boolean> {
  await confirmed("local", HERE_LIMIT_MS);
  return dropSession();
}

/** Ends this browser's session and loads `href` as a full page, so nothing of the account stays in memory. `false`: still signed in, no change of page. */
export async function signOutAndLoad(href: string): Promise<boolean> {
  if (!(await signOutHere())) return false;
  window.location.href = href;
  return true;
}

/** Ends every session of the account. If the server does not confirm that, at least this browser's. Never throws. */
export async function signOutEverywhere(): Promise<SignOutResult> {
  if (await confirmed("global", EVERYWHERE_LIMIT_MS)) return dropSession() ? "everywhere" : "failed";
  return (await signOutHere()) ? "here" : "failed";
}
