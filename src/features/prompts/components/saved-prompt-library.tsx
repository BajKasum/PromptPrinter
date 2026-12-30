"use client";

import type { ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import { SavedPromptList } from "@/features/prompts/components/saved-prompt-list";
import { OPEN_PROMPT_PARAM, savedPromptsPath } from "@/shared/lib/open-prompt";

/**
 * The list on /prompts and on a project's results page, which opens the prompt named in the address (shared/lib/open-prompt.ts).
 * Once its card is open the id leaves the address: choosing the same prompt again in the palette is then a new address and opens it
 * again.
 */
export function SavedPromptLibrary(props: Omit<ComponentProps<typeof SavedPromptList>, "asked">) {
  const id = useSearchParams().get(OPEN_PROMPT_PARAM);
  const path = savedPromptsPath(props.older?.projectId);
  const asked = id ? { id, onOpened: () => window.history.replaceState(null, "", path) } : undefined;
  return <SavedPromptList {...props} asked={asked} />;
}
