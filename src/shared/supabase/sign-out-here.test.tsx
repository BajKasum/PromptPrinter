import { beforeEach, expect, it, vi } from "vitest";
import { claimDrafts, saveDraft } from "@/shared/lib/chat-drafts";
import { signOutHere } from "./sign-out-here";

// "Sign in again" in the settings and "use another account" at the second factor: only this browser's session ends, and no unsent
// text stays behind, even when signing out fails.

const signOut = vi.fn();
vi.mock("@/shared/supabase/client", () => ({ createClient: () => ({ auth: { signOut } }) }));

beforeEach(() => {
  window.localStorage.clear();
  claimDrafts("u1");
  saveDraft("u1", "new", "Entwurf");
  signOut.mockReset();
});

it("beendet nur diese Sitzung und entfernt die Entwürfe", async () => {
  signOut.mockResolvedValue({ error: null });
  await signOutHere();
  expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(window.localStorage).toHaveLength(0);
});

it("entfernt sie auch, wenn das Abmelden scheitert, und wirft nicht", async () => {
  signOut.mockRejectedValue(new Error("offline"));
  await expect(signOutHere()).resolves.toBeUndefined();
  expect(window.localStorage).toHaveLength(0);
});
