"use client";

import "client-only";

import { useCallback, useEffect, useRef } from "react";
import { startFromCaret } from "@/shared/lib/start-from-prompt";

/** The composer's cursor: after a starting idea, for "refine otherwise", and in a starting text (?from=). */
export function useComposerFocus(initialInput: string | undefined, setInput: (value: string) => void) {
  const composerRef = useRef<HTMLTextAreaElement>(null);
  // Starting ideas in the empty standalone chat (#156): a tap fills the field and puts the cursor at the end, sending only when the
  // user wants it.
  const pickSuggestion = (text: string) => {
    setInput(text);
    requestAnimationFrame(() => {
      const el = composerRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(text.length, text.length);
    });
  };
  const focusComposer = useCallback(() => composerRef.current?.focus(), []);
  // A starting text: cursor at the end of the first line, where the person writes what should change about the prompt.
  useEffect(() => {
    const el = composerRef.current;
    if (!initialInput || !el) return;
    const caret = startFromCaret(initialInput);
    el.focus();
    el.setSelectionRange(caret, caret);
    el.scrollTop = 0;
  }, [initialInput]);
  return { composerRef, pickSuggestion, focusComposer };
}
