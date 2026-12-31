"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/shared/ui/button";
import { useT } from "@/shared/i18n/provider";
import { TAG_COLORS, TAG_NAME_MAX, type PromptTag } from "@/shared/lib/prompt-tags";
import type { TagDraft, TagProblem } from "@/features/prompts/components/prompt-tags-provider";
import { TagDot } from "@/features/prompts/components/tag-chip";

/** Name and colour of a new or an existing tag. `onSave` returns what went wrong, the entry then stays. */
export function TagForm({
  tag,
  onSave,
  onCancel,
}: {
  tag?: PromptTag;
  onSave: (draft: TagDraft) => Promise<TagProblem | null>;
  onCancel: () => void;
}) {
  const t = useT();
  const id = useId();
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? "accent");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<TagProblem | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    setProblem(null);
    const failed = await onSave({ name: name.trim(), color });
    setSaving(false);
    setProblem(failed);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <label htmlFor={`${id}-name`} className="mb-1 block text-[12.5px] font-medium text-foreground">
          {t.tags.name}
        </label>
        <input
          id={`${id}-name`}
          autoFocus
          value={name}
          maxLength={TAG_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={problem === "taken" || undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          className="w-full rounded-lg border border-border-strong bg-background px-3 py-2 text-[14px] text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>
      <fieldset>
        <legend className="mb-1 text-[12.5px] font-medium text-foreground">{t.tags.color}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {TAG_COLORS.map((key) => (
            <label key={key} className="inline-flex items-center gap-1.5 text-[13px] text-foreground">
              <input type="radio" name={`${id}-color`} checked={color === key} onChange={() => setColor(key)} className="accent-accent-text" />
              <TagDot color={key} />
              {t.tags.colors[key]}
            </label>
          ))}
        </div>
      </fieldset>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-[13px] text-destructive">
          {t.tags.problems[problem]}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button type="submit" size="sm" disabled={saving || !name.trim()}>
          {t.common.save}
        </Button>
      </div>
    </form>
  );
}
