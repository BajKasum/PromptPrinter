"use client";

import { useState, type ComponentProps } from "react";
import { Chat } from "@/features/chat/components/chat";
import type { ChatLeftover } from "@/features/chat/hooks/use-private-chat-end";

/**
 * The chat on /chats/new, the only place that offers the private mode. "New chat" during a private chat leads to this same address, so
 * the page doesn't change; a new `key` ends the private chat and shows an empty one, without the starting prompt of the address.
 */
export function NewChat(props: Omit<ComponentProps<typeof Chat>, "onLeavePrivate">) {
  const [restart, setRestart] = useState<{ round: number; left: ChatLeftover } | null>(null);
  const restarted = restart && {
    initialInput: undefined,
    fromPromptId: undefined,
    versionTarget: undefined,
    ...restart.left,
  };
  return (
    <Chat
      {...props}
      {...restarted}
      key={restart?.round ?? 0}
      onLeavePrivate={(left) => setRestart((before) => ({ round: (before?.round ?? 0) + 1, left }))}
    />
  );
}
