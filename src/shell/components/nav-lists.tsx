"use client";

import { Star } from "lucide-react";
import { HoverPrefetchLink } from "@/shared/ui/hover-prefetch-link";
import { cn } from "@/shared/lib/utils";
import { useT } from "@/shared/i18n/provider";
import { ChatRowMenu, useChatRowMenu } from "@/features/chat/components/chat-row-menu";

// The chat and project lists of the app navigation, once for sidebar and mobile drawer. Here stands when a row counts as active
// and how it looks; the two views give only row height, font size and the closing.

export type SidebarChat = { id: string; title: string };
export type SidebarProject = { id: string; name: string; isFavorite: boolean };

// The row language also for the other links in the drawer: accent stripe, weight and a light tint, because the stripe alone gets
// lost when skimming a long list. The collapsed bar carries the same tint.
export const ACTIVE_ROW =
  "relative rounded-md bg-accent-subtle font-medium text-foreground before:absolute before:inset-y-[6px] before:left-0 before:w-[3px] before:rounded-full before:bg-accent before:content-['']";
export const INACTIVE_ROW = "text-foreground/70 hover:bg-surface-hover hover:text-foreground";

/** Which of the two lists is visible. It follows the address; everything outside projects shows the chats. */
export function navTab(pathname: string): "chats" | "projects" {
  return pathname === "/projects" || pathname.startsWith("/projects/") ? "projects" : "chats";
}

type ListProps = {
  pathname: string;
  /** Row height and font size of the view. */
  rowClassName: string;
  /** When tapping a row, e.g. to close the drawer. */
  onNavigate?: () => void;
};

function EmptyHint({ children }: { children: string }) {
  return <p className="px-3 py-1.5 text-[12px] leading-relaxed text-tertiary">{children}</p>;
}

export function ChatNavList({ items, pathname, rowClassName, onNavigate }: ListProps & { items: SidebarChat[] }) {
  const t = useT();
  if (items.length === 0) return <EmptyHint>{t.shell.firstChatHint}</EmptyHint>;

  return items.map((c) => (
    <ChatNavRow
      key={c.id}
      chat={c}
      active={pathname === `/chats/${c.id}`}
      rowClassName={rowClassName}
      onNavigate={onNavigate}
    />
  ));
}

function ChatNavRow({
  chat,
  active,
  rowClassName,
  onNavigate,
}: Pick<ListProps, "rowClassName" | "onNavigate"> & { chat: SidebarChat; active: boolean }) {
  const menu = useChatRowMenu();
  return (
    <div className="group relative" onContextMenu={menu.onContextMenu}>
      <HoverPrefetchLink
        href={`/chats/${chat.id}`}
        onClick={onNavigate}
        title={chat.title}
        aria-current={active ? "page" : undefined}
        className={cn(
          // On the right there is room for the menu button wherever it is visible.
          "block truncate rounded-md pl-3.5 pr-9 transition-colors md:pointer-fine:pr-3 md:pointer-fine:group-focus-within:pr-9 md:pointer-fine:group-hover:pr-9",
          rowClassName,
          active ? ACTIVE_ROW : INACTIVE_ROW
        )}
      >
        {chat.title}
      </HoverPrefetchLink>
      <ChatRowMenu chat={chat} menu={menu} className="absolute inset-y-0 right-1 my-auto h-7 w-7" />
    </div>
  );
}

export function ProjectNavList({
  items,
  pathname,
  rowClassName,
  onNavigate,
}: ListProps & { items: SidebarProject[] }) {
  const t = useT();
  if (items.length === 0) return <EmptyHint>{t.shell.noProjectsHint}</EmptyHint>;

  return items.map((p) => {
    // Subpages (chats, results) belong to the same project.
    const active = pathname === `/projects/${p.id}` || pathname.startsWith(`/projects/${p.id}/`);
    return (
      <HoverPrefetchLink
        key={p.id}
        href={`/projects/${p.id}`}
        onClick={onNavigate}
        title={p.name}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2 rounded-md pl-3.5 pr-3 transition-colors",
          rowClassName,
          active ? ACTIVE_ROW : INACTIVE_ROW
        )}
      >
        <span className="min-w-0 flex-1 truncate">{p.name}</span>
        {p.isFavorite && (
          <Star aria-label={t.shell.pinned} className="h-3 w-3 shrink-0 fill-current text-accent-text/70" />
        )}
      </HoverPrefetchLink>
    );
  });
}
