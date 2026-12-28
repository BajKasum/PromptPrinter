"use client";

import "client-only";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { secondaryNav } from "@/shell/lib/nav";
import { matchesShortcut } from "@/shell/lib/shortcuts";

// Global listener for the account menu shortcuts (Ctrl/⌘ + comma etc.), defined in shell/lib/nav.ts. Also runs
// while focus is in the chat input: none of the shortcuts produces text, and that is exactly where one mostly sits when wanting to
// get to the settings quickly.
// `onNavigate` closes what lies over the page (the sidebar stays mounted across page changes, and so does its open dialog). It must be
// stable, otherwise the listener is registered anew on every render.
export function useNavShortcuts(onNavigate: () => void) {
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Held down, keydown fires repeatedly; one navigation suffices. isComposing: in the middle of IME input (e.g. Japanese) the key
      // belongs to the input method, not to us.
      if (e.repeat || e.isComposing) return;
      for (const item of secondaryNav) {
        if (item.shortcut && matchesShortcut(e, item.shortcut)) {
          e.preventDefault();
          onNavigate();
          router.push(item.href);
          return;
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, onNavigate]);
}
