import { mapSavedPromptRows, type SavedPrompt } from "@/shared/lib/saved-prompts";

/** A saved prompt in the list, with the project in which a new chat takes it as a starting point, and its tags. */
export type ListedPrompt = SavedPrompt & { projectId?: string | null; tagIds?: string[] };

type Row = Parameters<typeof mapSavedPromptRows>[0][number] & {
  project_id: string | null;
  saved_prompt_tags?: { tag_id: string }[];
};

/** Rows read with `listedColumns` as the list shows them. */
export function listedPrompts(rows: Row[], fallbackTitle: string): ListedPrompt[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return mapSavedPromptRows(rows, fallbackTitle).map((prompt) => ({
    ...prompt,
    projectId: byId.get(prompt.id)?.project_id ?? null,
    tagIds: (byId.get(prompt.id)?.saved_prompt_tags ?? []).map((link) => link.tag_id),
  }));
}
