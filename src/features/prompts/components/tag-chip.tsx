"use client";

import { useT } from "@/shared/i18n/provider";
import type { PromptTag, TagColor } from "@/shared/lib/prompt-tags";
import { cn } from "@/shared/lib/utils";
import { usePromptTags } from "@/features/prompts/components/prompt-tags-provider";

const DOT: Record<TagColor, string> = {
  neutral: "bg-tertiary",
  accent: "bg-accent-text",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

export function TagDot({ color }: { color: TagColor }) {
  return <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", DOT[color])} />;
}

/** The colour is only the dot: the name always stands in the text colour, so it stays readable with every tag colour. */
export function TagChip({ tag }: { tag: PromptTag }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-strong bg-surface-raised px-2 py-0.5 text-[12px] text-foreground">
      <TagDot color={tag.color} />
      <span className="truncate">{tag.name}</span>
    </span>
  );
}

/** The tags on a card. A deleted tag is missing in the provider and disappears here by itself. */
export function PromptTagChips({ tagIds }: { tagIds?: string[] }) {
  const t = useT();
  const shown = usePromptTags()?.tags.filter((tag) => tagIds?.includes(tag.id)) ?? [];
  if (shown.length === 0) return null;
  return (
    <ul aria-label={t.tags.title} className="flex flex-wrap gap-1.5 px-4 pb-3 pl-[42px]">
      {shown.map((tag) => (
        <li key={tag.id} className="min-w-0 max-w-full">
          <TagChip tag={tag} />
        </li>
      ))}
    </ul>
  );
}
