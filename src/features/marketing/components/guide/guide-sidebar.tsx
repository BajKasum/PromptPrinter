"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { GuideContents } from "@/features/marketing/components/guide/guide-contents";
import { cn } from "@/shared/lib/utils";

const PANEL_ID = "guide-sidebar-panel";
const noUpdates = () => () => {};

/** Das offene Kapitel in der Leiste sichtbar machen. Es scrollt nur die Leiste, nie die Seite. */
export function revealCurrent(panel: HTMLElement | null) {
  const item = panel?.querySelector('a[aria-current="page"]')?.closest("li");
  if (!panel || !item) return;
  const frame = panel.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  const below = box.bottom - frame.bottom;
  // Passt das Kapitel samt Abschnitten nicht in die Leiste, gewinnt sein Titel oben.
  if (below > 0) panel.scrollTop += Math.min(below, box.top - frame.top);
  else if (box.top < frame.top) panel.scrollTop -= frame.top - box.top;
}

// Die Seitenleiste ab `lg`: am linken Fensterrand, unter dem Kopf der Website, mit eigenem Scrollstand. Der Knopf
// oben klappt sie zu einem schmalen Streifen zusammen. Die Wahl steht nur im Speicher der Seite (kein Cookie, kein
// localStorage). Ohne JavaScript ist die Leiste offen.
export function GuideSidebar({ slug, open, onToggle }: { slug?: string; open: boolean; onToggle: () => void }) {
  // Ohne JavaScript schaltet der Knopf nichts: er erscheint erst, wenn der Browser die Seite übernommen hat.
  const ready = useSyncExternalStore(noUpdates, () => true, () => false);
  const panel = useRef<HTMLDivElement>(null);
  const Icon = open ? PanelLeftClose : PanelLeftOpen;

  useEffect(() => {
    if (open) revealCurrent(panel.current);
  }, [slug, open]);

  return (
    <aside
      aria-label="Guide contents"
      className={cn(
        // pt-6 am Kopf der Leiste: die Wasserkante hängt 18 px über ihren oberen Rand.
        "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col self-start border-r border-border lg:flex",
        open ? "w-64 xl:w-80" : "w-14"
      )}
    >
      <div className={cn("pb-3 pt-6", open ? "px-3" : "px-2.5")}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={PANEL_ID}
          title={open ? "Hide contents" : "Show contents"}
          className={cn(
            "touch-hit-y focus-glow relative flex h-9 items-center rounded-lg border border-border bg-surface-raised text-[13.5px] font-medium text-foreground transition-colors hover:border-border-strong",
            open ? "w-full justify-between px-3" : "w-9 justify-center",
            !ready && "invisible"
          )}
        >
          <span className={open ? undefined : "sr-only"}>Contents</span>
          <Icon aria-hidden className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.8} />
        </button>
      </div>
      <div id={PANEL_ID} ref={panel} hidden={!open} className="min-h-0 flex-1 overflow-y-auto px-3 pb-8">
        <GuideContents slug={slug} />
      </div>
    </aside>
  );
}
