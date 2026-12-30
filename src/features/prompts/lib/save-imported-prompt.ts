import { shortTitle } from "@/shared/lib/saved-prompts";
import { storableText } from "@/shared/lib/storable-text";
import type { createClient } from "@/shared/supabase/client";

/** `full`: the account's ceiling for saved prompts is reached, trying again doesn't help. */
export type ImportWrite = { status: "written"; id: string } | { status: "full" | "failed" };

/** What the ceiling triggers raise (migrations 0051 and 0062). */
const CEILING_REACHED = "P0001";

/** Saves a prompt from a file as a new one, without chat, in the project if one is named. Written with the browser client under RLS. */
export async function saveImportedPrompt(
  supabase: ReturnType<typeof createClient>,
  { userId, projectId, title, prompt }: { userId: string; projectId?: string; title: string; prompt: string }
): Promise<ImportWrite> {
  const { data, error } = await supabase
    .from("saved_prompts")
    .insert({
      project_id: projectId ?? null,
      user_id: userId,
      outputs: { prompt: storableText(prompt), title: shortTitle(storableText(title).trim()) },
    })
    .select("id");
  if (error?.code === CEILING_REACHED) return { status: "full" };
  return error || !data?.length ? { status: "failed" } : { status: "written", id: data[0].id as string };
}
