"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Download, Ellipsis, Loader2 } from "lucide-react";
import { useChatDownload } from "@/features/chat/hooks/use-chat-download";
import { useT } from "@/shared/i18n/provider";
import { fmt } from "@/shared/i18n/format";
import { cn } from "@/shared/lib/utils";
import { useModal } from "@/shared/ui/dialog";

// The menu of a chat row, once for the sidebar, the mobile drawer and the chat lists. Two ways in: right-click on the row (Android
// reports a long press the same way) and the "…" button, for touch and keyboard.
//
// A window with ordinary buttons, no ARIA "menu", like the account menu. In a portal because the sidebar clips its overflow, and
// modal so that Escape and Tab belong to the menu and not to the drawer beneath it.

type Point = { x: number; y: number };

/** Distance to the window's edge. */
const GUTTER = 8;

/** Where the menu of a row stands, `null` as long as it is closed. */
export function useChatRowMenu() {
  const [at, setAt] = useState<Point | null>(null);
  return {
    at,
    openAt: setAt,
    close: () => setAt(null),
    /** For the row's element. */
    onContextMenu(e: MouseEvent<HTMLElement>) {
      // React passes events up from the portal too; only the row itself has this menu.
      if (!e.currentTarget.contains(e.target as Node)) return;
      e.preventDefault();
      const row = e.currentTarget.getBoundingClientRect();
      // The menu key doesn't always come with a position.
      const byKey = e.clientX === 0 && e.clientY === 0;
      setAt(byKey ? { x: row.left + GUTTER, y: row.bottom } : { x: e.clientX, y: e.clientY });
    },
  };
}

/** The "…" button of a row together with the menu it opens. */
export function ChatRowMenu({
  chat,
  menu,
  className,
}: {
  chat: { id: string; title: string };
  menu: ReturnType<typeof useChatRowMenu>;
  className?: string;
}) {
  const t = useT();
  const label = fmt(t.chat.menuLabel, { title: chat.title });
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          const button = e.currentTarget.getBoundingClientRect();
          menu.openAt({ x: button.left, y: button.bottom + 4 });
        }}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={menu.at !== null}
        className={cn(
          "touch-hit-y relative flex shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface hover:text-foreground",
          // Hidden only where a mouse can reveal it: a tablet is wide enough for the sidebar and has no hover.
          "md:pointer-fine:opacity-0 md:pointer-fine:group-hover:opacity-100 md:pointer-fine:focus-visible:opacity-100 md:pointer-fine:aria-expanded:opacity-100",
          className
        )}
      >
        <Ellipsis className="h-4 w-4" />
      </button>
      {menu.at && <MenuPanel chat={chat} label={label} at={menu.at} onClose={menu.close} />}
    </>
  );
}

function MenuPanel({
  chat,
  label,
  at,
  onClose,
}: {
  chat: { id: string; title: string };
  label: string;
  at: Point;
  onClose: () => void;
}) {
  const t = useT();
  const panelRef = useRef<HTMLDivElement>(null);
  const { download, busy } = useChatDownload();
  useModal({ open: true, containerRef: panelRef, onClose });

  // Kept inside the window: a row at the bottom or a finger at the right edge would push it out.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const { width, height } = panel.getBoundingClientRect();
    panel.style.left = `${Math.max(GUTTER, Math.min(at.x, window.innerWidth - width - GUTTER))}px`;
    panel.style.top = `${Math.max(GUTTER, Math.min(at.y, window.innerHeight - height - GUTTER))}px`;
  }, [at]);

  return createPortal(
    <div
      className="fixed inset-0 z-90"
      // On click, not on pressing: the release would otherwise land on the row beneath and open the chat.
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="fixed min-w-48 rounded-xl border border-border bg-surface-raised p-1.5 shadow-elevated focus:outline-hidden"
      >
        <button
          type="button"
          // Stays open until the file is there: the second half of a double click would otherwise hit the row beneath.
          onClick={() => void download(chat).then(onClose)}
          aria-busy={busy}
          className="touch-hit-y relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-foreground/85 transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {t.chat.downloadMarkdown}
        </button>
      </div>
    </div>,
    document.body
  );
}
