"use client";

import "client-only";

import { useCallback, useEffect, useState } from "react";
import { MOD_SHORTCUTS, OVERVIEW_KEY } from "@/shared/lib/keyboard-shortcuts";
import { isModalOpen } from "@/shared/ui/dialog";
import { isTyping, matchesShortcut } from "@/shell/lib/shortcuts";

export type ShellDialog = "palette" | "shortcuts";

/**
 * The two dialogs a key opens from anywhere in the app: Ctrl/⌘ + K the command palette, "?" the list of shortcuts. At most one of them
 * is open, and the same key closes it again. Under another open dialog neither opens: it would lie hidden and take its keyboard.
 */
export function useShellDialog() {
  const [dialog, setDialog] = useState<ShellDialog | null>(null);
  const close = useCallback(() => setDialog(null), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.isComposing) return;
      if (matchesShortcut(e, MOD_SHORTCUTS.palette)) {
        e.preventDefault();
        // The own dialogs count as open windows too, so the own state decides first. From the list the key it names leads on.
        const modalOpen = isModalOpen();
        setDialog((now) => (now === "palette" ? null : now === "shortcuts" || !modalOpen ? "palette" : now));
      } else if (e.key === OVERVIEW_KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !isTyping(e.target)) {
        e.preventDefault();
        const modalOpen = isModalOpen();
        setDialog((now) => (now === "shortcuts" ? null : modalOpen ? now : "shortcuts"));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return { dialog, show: setDialog, close };
}
