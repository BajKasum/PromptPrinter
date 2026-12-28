"use client";

import { Fragment, useRef } from "react";
import { X } from "lucide-react";
import { useT } from "@/shared/i18n/provider";
import { KEYBOARD_SHORTCUTS, listedKeys } from "@/shared/lib/keyboard-shortcuts";
import { Dialog } from "@/shared/ui/dialog";
import { ScrollBox } from "@/shared/ui/scroll-region";
import { isMacPlatform } from "@/shell/lib/shortcuts";

/** All keyboard shortcuts of the app, from the same list as the help page /docs/keyboard-shortcuts. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  // The rows stand in the tree only after mount (dialog), so without hydration risk.
  const mac = isMacPlatform();

  return (
    <Dialog open={open} onClose={onClose} label={t.shortcuts.title} initialFocusRef={closeRef}>
      <div className="flex items-center justify-between gap-3 border-b border-border py-3 pl-5 pr-3">
        <h2 className="text-[15px] font-semibold text-foreground">{t.shortcuts.title}</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="touch-hit relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ScrollBox label={t.shortcuts.title} className="max-h-[70vh] overflow-y-auto px-5 py-1.5">
        <dl className="divide-y divide-border">
          {KEYBOARD_SHORTCUTS.map((entry) => {
            const { what, detail } = t.shortcuts.items[entry.id];
            return (
              <div key={entry.id} className="flex items-start justify-between gap-4 py-2.5">
                <dt className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-foreground">{what}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-normal text-secondary">{detail}</span>
                </dt>
                <dd className="flex shrink-0 items-center gap-1 pt-px">
                  {listedKeys(entry, mac, t.shell.ctrlKey).map((key, i) => (
                    <Fragment key={key}>
                      {/* Read out as "Ctrl K" rather than run together. */}
                      {i > 0 && <span className="sr-only"> </span>}
                      <kbd className="min-w-6 rounded border border-border bg-surface px-1.5 py-0.5 text-center font-sans text-[12px] text-foreground/80">
                        {key}
                      </kbd>
                    </Fragment>
                  ))}
                </dd>
              </div>
            );
          })}
        </dl>
      </ScrollBox>
    </Dialog>
  );
}
