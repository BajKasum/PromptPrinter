"use client";

import "client-only";

import { useEffect } from "react";
import { useStableCallback } from "@/features/chat/hooks/use-stable-callback";
import type { useChatTurn } from "@/features/chat/hooks/use-chat-turn";
import { onNewChat } from "@/shared/lib/new-chat-signal";

/** What the next chat takes over: the page's own values are as old as its loading. */
export type ChatLeftover = { needsKey: boolean; freePromptsLeft: number | null };

/** Reports "New chat" while the chat is private (new-chat-signal.ts). A normal chat needs nothing: it has its own address. */
export function usePrivateChatEnd(
  turn: Pick<ReturnType<typeof useChatTurn>, "privacy" | "keyRequired" | "freePromptsLeft">,
  onLeave?: (left: ChatLeftover) => void
) {
  const leave = useStableCallback(() => {
    if (turn.privacy === "on") onLeave?.({ needsKey: turn.keyRequired, freePromptsLeft: turn.freePromptsLeft });
  });
  useEffect(() => onNewChat(leave), [leave]);
}
