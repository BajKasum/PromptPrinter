"use client";

import { useId } from "react";
import { HatGlasses } from "lucide-react";
import { useT } from "@/shared/i18n/provider";
import { cn } from "@/shared/lib/utils";

// The private mode above the chat: the switch while the chat is still empty, and as long as it is on the notice that says so in words.
export function PrivateChatBar({
  on,
  canSwitch,
  onSwitch,
}: {
  on: boolean;
  /** Only an empty chat can change: what is stored stays stored. */
  canSwitch: boolean;
  onSwitch: (on: boolean) => void;
}) {
  const t = useT();
  const noticeId = useId();
  if (!on && !canSwitch) return null;
  return (
    <div className="flex flex-col items-end gap-3">
      {canSwitch && (
        <button
          type="button"
          aria-pressed={on}
          aria-describedby={on ? noticeId : undefined}
          title={t.chat.private.hint}
          onClick={() => onSwitch(!on)}
          className={cn(
            "touch-hit-y relative inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50",
            on
              ? "border-accent/50 bg-accent/10 text-foreground"
              : "border-border text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-foreground"
          )}
        >
          <HatGlasses aria-hidden className="h-4 w-4" strokeWidth={2} />
          {t.chat.private.button}
        </button>
      )}
      {on && (
        <div
          id={noticeId}
          role="note"
          className="flex w-full gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-[13px] leading-relaxed text-secondary"
        >
          <HatGlasses aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
          <div>
            <p className="font-medium text-foreground">{t.chat.private.notice}</p>
            <p>{t.chat.private.stays}</p>
          </div>
        </div>
      )}
    </div>
  );
}
