import "client-only";
import { clearAllDrafts } from "@/shared/lib/chat-drafts";
import { createClient } from "@/shared/supabase/client";

/** Ends only this browser's session and removes its unsent chat drafts. Never throws: if it fails, the page after it shows the way again. */
export async function signOutHere(): Promise<void> {
  try {
    await createClient().auth.signOut({ scope: "local" });
  } catch {
    /* offline or already signed out */
  }
  clearAllDrafts();
}
