"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/shared/supabase/client";
import { fmt } from "@/shared/i18n/format";
import { useT } from "@/shared/i18n/provider";
import { TAGS_PER_PROMPT } from "@/shared/lib/plans";
import { tagProblem, usePromptTags, type TagProblem } from "@/features/prompts/components/prompt-tags-provider";
import { TagDot } from "@/features/prompts/components/tag-chip";
import { TagForm } from "@/features/prompts/components/tag-form";

/** Puts tags on an unfolded card and takes them off. A change shows at once and is taken back if it was not written. */
export function PromptTagEditor({
  promptId,
  tagIds = [],
  onTag,
}: {
  promptId: string;
  tagIds?: string[];
  onTag: (tagId: string, on: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const account = usePromptTags();
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<TagProblem | null>(null);
  // One write per tag at a time: a second click before the answer would overtake the first.
  const writing = useRef(new Set<string>());
  if (!account) return null;
  const { tags, userId, create } = account;
  const full = tags.filter((tag) => tagIds.includes(tag.id)).length >= TAGS_PER_PROMPT;

  async function set(tagId: string, on: boolean) {
    if (writing.current.has(tagId)) return;
    writing.current.add(tagId);
    setProblem(null);
    onTag(tagId, on);
    const links = createClient().from("saved_prompt_tags");
    const { error } = on
      ? await links.insert({ prompt_id: promptId, tag_id: tagId, user_id: userId })
      : await links.delete().eq("prompt_id", promptId).eq("tag_id", tagId).eq("user_id", userId);
    writing.current.delete(tagId);
    // "Taken" means the tag is on the prompt already, set in another tab.
    if (!error || tagProblem(error) === "taken") return router.refresh();
    onTag(tagId, !on);
    setProblem(tagProblem(error));
  }

  return (
    <div className="space-y-2 border-t border-border px-4 py-3">
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] font-medium text-foreground">{t.tags.title}</legend>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {tags.map((tag) => {
            const on = tagIds.includes(tag.id);
            return (
              <label key={tag.id} className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-[13px] text-foreground">
                <input
                  type="checkbox"
                  checked={on}
                  disabled={full && !on}
                  onChange={() => void set(tag.id, !on)}
                  className="accent-accent-text"
                />
                <TagDot color={tag.color} />
                <span className="truncate">{tag.name}</span>
              </label>
            );
          })}
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-accent-text transition-colors hover:bg-surface-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {t.tags.add}
            </button>
          )}
        </div>
      </fieldset>
      {full && <p className="text-[12.5px] text-muted-foreground">{fmt(t.tags.promptFull, { count: TAGS_PER_PROMPT })}</p>}
      {problem && (
        <p role="alert" className="text-[13px] text-destructive">
          {problem === "full" ? fmt(t.tags.promptFull, { count: TAGS_PER_PROMPT }) : t.tags.problems.failed}
        </p>
      )}
      {adding && (
        <TagForm
          onCancel={() => setAdding(false)}
          onSave={async (draft) => {
            const made = await create(draft);
            if (typeof made === "string") return made;
            setAdding(false);
            if (!full) await set(made.id, true);
            return null;
          }}
        />
      )}
    </div>
  );
}
