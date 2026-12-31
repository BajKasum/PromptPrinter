"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tags, X } from "lucide-react";
import { useT } from "@/shared/i18n/provider";
import { taggedPath } from "@/shared/lib/prompt-tags";
import { cn } from "@/shared/lib/utils";
import { usePromptTags } from "@/features/prompts/components/prompt-tags-provider";
import { TagDot } from "@/features/prompts/components/tag-chip";
import { TagManager } from "@/features/prompts/components/tag-manager";

const LINK = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-accent-text transition-colors hover:bg-surface-hover";

/** Narrows /prompts to the prompts carrying all chosen tags. The choice stands in the address, the server filters. */
export function TagFilter({ wanted, total }: { wanted: string[]; total: string }) {
  const t = useT();
  const router = useRouter();
  const [managing, setManaging] = useState(false);
  const tags = usePromptTags()?.tags ?? [];
  const show = (ids: string[]) => router.push(taggedPath(ids), { scroll: false });

  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {tags.length > 0 && (
          <div role="group" aria-label={t.tags.filter} className="flex min-w-0 flex-wrap gap-2">
            {tags.map((tag) => {
              const on = wanted.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => show(on ? wanted.filter((id) => id !== tag.id) : [...wanted, tag.id])}
                  className={cn(
                    "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] text-foreground transition-colors",
                    on ? "border-accent-text bg-accent-subtle font-medium" : "border-border-strong bg-surface hover:bg-surface-hover"
                  )}
                >
                  <TagDot color={tag.color} />
                  <span className="truncate">{tag.name}</span>
                </button>
              );
            })}
          </div>
        )}
        {wanted.length > 0 && (
          <button type="button" onClick={() => show([])} className={LINK}>
            <X className="h-3.5 w-3.5" aria-hidden />
            {t.tags.clear}
          </button>
        )}
        <button type="button" onClick={() => setManaging(true)} className={LINK}>
          <Tags className="h-3.5 w-3.5" aria-hidden />
          {t.tags.manage}
        </button>
      </div>
      {/* Always mounted, so a screen reader announces the number when it changes. */}
      <p role="status" className="text-[12.5px] text-muted-foreground">
        {wanted.length > 0 && `${total}. ${t.tags.filterHint}`}
      </p>
      <TagManager
        open={managing}
        onClose={() => setManaging(false)}
        onRemoved={(id) => (wanted.includes(id) ? router.replace(taggedPath(wanted.filter((other) => other !== id)), { scroll: false }) : router.refresh())}
      />
    </div>
  );
}
