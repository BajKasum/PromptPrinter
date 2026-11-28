/**
 * Der Schreibweg von "Prompt speichern" im Chat (components/save-prompt-button.tsx): als neue Version eines
 * gespeicherten Prompts oder als neuer Prompt, der Projekt und Chat vermerkt. Geschrieben wird mit dem Browser-Client
 * unter RLS.
 */
import { derivePromptTitle } from "@/shared/lib/saved-prompts";
import { writeSavedPrompt, type SavedPromptWrite } from "@/shared/lib/saved-prompt-write";
import type { VersionTarget } from "@/shared/lib/prompt-versions";
import type { createClient } from "@/shared/supabase/client";

export async function saveChatPrompt(
  supabase: ReturnType<typeof createClient>,
  {
    userId,
    prompt,
    versionOf,
    projectId,
    conversationId,
    fallbackTitle,
  }: {
    userId: string;
    prompt: string;
    /** Der Prompt, dessen neue Version entsteht; null legt einen neuen an. */
    versionOf: VersionTarget | null;
    projectId?: string | null;
    conversationId?: string | null;
    fallbackTitle: string;
  }
): Promise<SavedPromptWrite["status"]> {
  if (versionOf) {
    // Die neue Version ersetzt den Text, den dieser Chat kennt. Steht inzwischen ein anderer in der Zeile, wird
    // nichts geschrieben.
    const change = { id: versionOf.id, userId, patch: { prompt }, expectedPrompt: versionOf.prompt };
    return (await writeSavedPrompt(supabase, change)).status;
  }
  const { data, error } = await supabase
    .from("saved_prompts")
    .insert({
      project_id: projectId ?? null,
      conversation_id: conversationId ?? null,
      user_id: userId,
      outputs: { prompt, title: derivePromptTitle(prompt, fallbackTitle) },
    })
    .select("id");
  return error || !data?.length ? "failed" : "written";
}
