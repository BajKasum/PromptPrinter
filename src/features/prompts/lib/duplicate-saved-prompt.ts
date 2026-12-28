import { TITLE_MAX } from "@/shared/lib/saved-prompts";
import { cutText, storableText } from "@/shared/lib/storable-text";
import type { createClient } from "@/shared/supabase/client";

/** `full`: the account's ceiling for saved prompts is reached, trying again doesn't help. */
export type DuplicateWrite =
  | { status: "written"; id: string; title: string; createdAt: string }
  | { status: "full" | "failed" };

/** What the ceiling triggers raise (migrations 0051 and 0062). */
const CEILING_REACHED = "P0001";

/**
 * The copy's title: the old one plus the suffix (" (copy)"), within the title limit. A title that is already at the limit
 * is cut at the front of the suffix, never inside it, so the copy still says it is one.
 */
export function duplicateTitle(title: string, suffix: string): string {
  const base = storableText(title).trim();
  if (base.length + suffix.length <= TITLE_MAX) return `${base}${suffix}`;
  return `${cutText(base, TITLE_MAX - suffix.length - 1).trimEnd()}…${suffix}`;
}

/**
 * Duplicates a saved prompt as a new one with the same text and project. The version history stays with the original (the
 * insert trigger writes the copy's version 1), the copy is not shared, and `conversation_id` stays empty so the chat the
 * original came from does not offer the copy as its new version. Written with the browser client under RLS, `user_id`
 * explicit as in save-chat-prompt.ts.
 */
export async function duplicateSavedPrompt(
  supabase: ReturnType<typeof createClient>,
  {
    userId,
    title,
    content,
    projectId,
    suffix,
  }: {
    userId: string;
    title: string;
    content: string;
    projectId?: string | null;
    /** The translated " (copy)" that marks the new title. */
    suffix: string;
  }
): Promise<DuplicateWrite> {
  const copyTitle = duplicateTitle(title, suffix);
  const { data, error } = await supabase
    .from("saved_prompts")
    .insert({
      project_id: projectId ?? null,
      conversation_id: null,
      user_id: userId,
      outputs: { prompt: storableText(content), title: copyTitle },
    })
    .select("id, created_at");
  if (error?.code === CEILING_REACHED) return { status: "full" };
  if (error || !data?.length) return { status: "failed" };
  return {
    status: "written",
    id: data[0].id as string,
    title: copyTitle,
    createdAt: data[0].created_at as string,
  };
}
