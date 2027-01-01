"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Chat } from "@/features/chat/components/chat";
import type { ChatLeftover } from "@/features/chat/hooks/use-private-chat-end";
import { useStableCallback } from "@/features/chat/hooks/use-stable-callback";
import { draftSlot, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";
import { takeIdea } from "@/shared/lib/idea-handoff";

type Restart = { round: number; left?: ChatLeftover; idea?: string };

/** Makes the idea the draft of "new chat", so that a reload keeps it. Never over another draft: then false. */
function keptAsDraft(userId: string | undefined, idea: string): boolean {
  if (!userId) return false;
  const slot = draftSlot({});
  if (!loadDraft(userId, slot)) saveDraft(userId, slot, idea);
  return loadDraft(userId, slot) === idea;
}

/**
 * The chat on /chats/new, the only place that offers the private mode. "New chat" during a private chat leads to this same address, so
 * the page doesn't change; a new `key` ends the private chat and shows an empty one, without the starting prompt of the address.
 * A text from outside (`#idea=`, idea-handoff.ts) is known only in the browser and starts the chat anew with it in the input, unsent.
 */
export function NewChat(props: Omit<ComponentProps<typeof Chat>, "onLeavePrivate">) {
  const [restart, setRestart] = useState<Restart | null>(null);
  const begin = (next: Omit<Restart, "round">) => setRestart((before) => ({ round: (before?.round ?? 0) + 1, ...next }));

  const adoptIdea = useStableCallback(() => {
    const idea = takeIdea();
    // "Use as starting point" is the person's own choice and stays.
    if (!idea || props.initialInput) return;
    // As a draft the chat restores it by itself. Otherwise it is starting text, and the other draft stays stored.
    begin({ idea: keptAsDraft(props.userId, idea) ? undefined : idea });
  });
  useEffect(adoptIdea, [adoptIdea]);

  const restarted = restart && {
    initialInput: restart.idea,
    fromPromptId: undefined,
    versionTarget: undefined,
    ...restart.left,
  };
  return <Chat {...props} {...restarted} key={restart?.round ?? 0} onLeavePrivate={(left) => begin({ left })} />;
}
