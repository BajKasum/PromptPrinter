"use client";

import "client-only";

import { useEffect, useState } from "react";
import { isModalOpen } from "@/shared/ui/dialog";

/** Is the event aimed at a field someone types in? Then a `?` is text, not a shortcut. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null;
}

/**
 * The `?` key opens the shortcuts dialog and closes it again. It does nothing while someone types (a `?` in the chat
 * stays a `?`) and nothing while another dialog is open, so it never stacks a second window over the command palette.
 * Registered in the sidebar and only there, like useNavShortcuts: the sidebar is mounted exactly once in every (app)
 * layout, a second listener would toggle twice and cancel itself out.
 */
export function useShortcutsDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat || e.isComposing) return;
      if (open) {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (isModalOpen() || isTypingTarget(e.target)) return;
      e.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return { open, setOpen };
}
