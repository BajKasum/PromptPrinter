"use client";

import { X } from "lucide-react";
import { Dialog } from "@/shared/ui/dialog";
import { KEYBOARD_SHORTCUTS, formatEntryKeys } from "@/shared/lib/keyboard-shortcuts";
import { isMacPlatform } from "@/shared/lib/shortcuts";
import { useT } from "@/shared/i18n/provider";

/**
 * Every keyboard shortcut in one small dialog, opened with `?` or from the command palette. The list comes from
 * shared/lib/keyboard-shortcuts.ts, the same one the public help page reads. Escape and a click outside close it
 * through the shared Dialog frame; `?` again closes it in use-shortcuts-dialog.ts.
 */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  // The rows stand in the tree only after mount (dialog), so without hydration risk.
  const mac = isMacPlatform();

  return (
    <Dialog open={open} onClose={onClose} label={t.shortcuts.title}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[14px] font-medium text-foreground">{t.shortcuts.title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          <X className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>
      <ul className="max-h-[60vh] overflow-y-auto p-1.5">
        {KEYBOARD_SHORTCUTS.map((entry) => (
          <li key={entry.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] text-foreground">{t.shortcuts.actions[entry.id]}</span>
              <span className="mt-0.5 block text-[12.5px] leading-[1.5] text-muted-foreground">
                {t.shortcuts.details[entry.id]}
              </span>
            </span>
            <kbd className="shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[12px] tabular-nums tracking-wide text-foreground/80">
              {formatEntryKeys(entry, mac, t.shell.ctrlKey)}
            </kbd>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
