"use client";

import "client-only";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/shared/i18n/provider";
import { signOutEverywhere } from "@/shared/supabase/sign-out-here";
import { useOptionalToast } from "@/shared/ui/toast-context";

/**
 * Signing out in the account menu and in the mobile drawer: ends every session, removes unsent chat drafts and goes to the sign-in
 * page. `onlyHere`: the server did not confirm, only this browser is signed out, and SignOutNotice says so before the page changes.
 */
export function useSignOut(): { signingOut: boolean; onlyHere: boolean; signOut: () => Promise<void> } {
  const t = useT();
  const router = useRouter();
  const toaster = useOptionalToast();
  const [signingOut, setSigningOut] = useState(false);
  const [onlyHere, setOnlyHere] = useState(false);

  async function signOut() {
    setSigningOut(true);
    const result = await signOutEverywhere();
    if (result === "everywhere") {
      router.push("/login");
      router.refresh();
    } else if (result === "here") {
      setOnlyHere(true);
    } else {
      setSigningOut(false);
      toaster?.toast({ ...t.signOut.failed, variant: "error" });
    }
  }

  return { signingOut, onlyHere, signOut };
}
