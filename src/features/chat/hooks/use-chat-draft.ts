"use client";

import "client-only";

import { useEffect, useRef } from "react";
import { useStableCallback } from "@/features/chat/hooks/use-stable-callback";
import type { useChatTurn } from "@/features/chat/hooks/use-chat-turn";
import { claimDrafts, draftSlot, loadDraft, removeDraft, saveDraft } from "@/shared/lib/chat-drafts";

const SAVE_DELAY_MS = 500;

/**
 * Keeps the unsent text of this chat in the browser (chat-drafts.ts) and puts it back after a reload or on returning. It only ever
 * fills the input, it never sends. Without `userId` nothing is stored or restored, and in a private chat nothing is stored: switching it
 * on removes the draft of the text already typed, and text typed in private stays out after switching it off (Privacy).
 */
export function useChatDraft({
  userId,
  projectId,
  initialConversationId,
  initialInput,
  turn,
}: {
  userId?: string;
  projectId?: string;
  initialConversationId?: string;
  /** "Use as starting point" filled the input: that text wins, and the draft of "new chat" stays as it is. */
  initialInput?: string;
  turn: Pick<ReturnType<typeof useChatTurn>, "conversationId" | "privacy" | "lastAssistantIndex" | "pending" | "input" | "setInput">;
}) {
  const { input, setInput } = turn;
  // A new chat counts under its id only from its first complete reply on: a failed first turn deletes the conversation again
  // (rollbackTurn), and a draft under that id would never be found. `pending.complete` comes before the navigation to /chats/[id].
  const answered = turn.lastAssistantIndex >= 0 || turn.pending?.complete;
  const chatId = initialConversationId ?? (answered ? turn.conversationId : undefined);
  const paused = turn.privacy !== "off";
  const slot = userId && !paused && (chatId || !initialInput) ? draftSlot({ conversationId: chatId, projectId }) : null;
  // What the storage was last told. Starts with the first render, so nothing is written before the stored draft has been read.
  const written = useRef({ slot, input });
  const restored = useRef("");

  const write = useStableCallback(() => {
    const before = written.current;
    if (!userId || (before.slot === slot && before.input === input)) return;
    written.current = { slot, input };
    // The chat got its id: the text moves along instead of also showing up in the next new chat.
    if (before.slot && before.slot !== slot && before.input) removeDraft(userId, before.slot);
    if (slot) saveDraft(userId, slot, input, projectId);
  });

  const restore = useStableCallback(() => {
    if (!userId) return;
    claimDrafts(userId);
    const draft = slot && loadDraft(userId, slot);
    if (!draft || input) return;
    restored.current = draft;
    setInput(draft);
  });

  useEffect(() => {
    restore();
    const onHidden = () => {
      if (document.visibilityState === "hidden") write();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", write);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", write);
      write();
    };
  }, [restore, write]);

  useEffect(() => {
    // Sending and emptying the input remove the draft at once. A restored text is noted at once, so that this also holds right after.
    if (!input || paused || input === restored.current) return write();
    const timer = setTimeout(write, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [slot, input, paused, write]);
}
