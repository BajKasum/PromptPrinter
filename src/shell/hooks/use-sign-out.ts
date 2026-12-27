"use client";

import "client-only";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearAllDrafts } from "@/shared/lib/chat-drafts";
import { createClient } from "@/shared/supabase/client";

/** Signing out in the account menu and in the mobile drawer: ends the session, removes unsent chat drafts and goes to the sign-in page. */
export function useSignOut(): { signingOut: boolean; signOut: () => Promise<void> } {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await createClient().auth.signOut();
      clearAllDrafts();
      router.push("/login");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  }

  return { signingOut, signOut };
}
