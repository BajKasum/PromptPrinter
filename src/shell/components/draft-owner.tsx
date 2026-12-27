"use client";

import { useEffect } from "react";
import { claimDrafts, watchSignOut } from "@/shared/lib/chat-drafts";

/** Unsent chat drafts belong to the signed-in account: whoever opens the app clears other accounts' and expired ones (chat-drafts.ts). */
export function DraftOwner({ userId }: { userId: string }) {
  useEffect(() => {
    claimDrafts(userId);
    return watchSignOut();
  }, [userId]);
  return null;
}
