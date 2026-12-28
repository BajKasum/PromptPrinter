"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, CopyPlus, Check, Trash2, FileDown, Pencil, SquarePen } from "lucide-react";
import { createClient } from "@/shared/supabase/client";
import { useToast } from "@/shared/ui/toast";
import { useCopyToClipboard } from "@/shared/lib/use-copy-to-clipboard";
import { relativeTime } from "@/shared/lib/utils";
import { useLocale, useT } from "@/shared/i18n/provider";
import { fmt } from "@/shared/i18n/format";
import { LOCALE_TAGS } from "@/shared/i18n/locales";
import { exportPromptPdf } from "@/features/prompts/lib/export-prompt-pdf";
import { duplicateSavedPrompt } from "@/features/prompts/lib/duplicate-saved-prompt";
import type { ListedPrompt } from "@/features/prompts/components/saved-prompt-list";

/** The bar under the text: when the prompt was saved, and copy, duplicate, rename, edit, PDF and delete. */
export function PromptCardBar({
  prompt,
  userId,
  editing,
  onRename,
  onEdit,
  onDelete,
  onDuplicate,
}: {
  prompt: ListedPrompt;
  userId: string;
  editing: boolean;
  onRename: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: (copy: ListedPrompt) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { toast } = useToast();
  const { copied, copy } = useCopyToClipboard();
  return (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <span className="px-1 text-[12px] text-tertiary">
            {fmt(t.prompts.savedAgo, {
              time: relativeTime(prompt.createdAt, LOCALE_TAGS[locale].intl, t.time.justNow),
            })}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => copy(prompt.content)}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent-subtle px-2.5 py-1 text-[12.5px] font-medium text-accent-text transition-colors hover:bg-accent/15"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? t.common.copied : t.common.copy}
            </button>
            <DuplicatePromptButton prompt={prompt} userId={userId} onDuplicate={onDuplicate} />
            <button
              type="button"
              onClick={onRename}
              aria-label={fmt(t.prompts.renameLabel, { title: prompt.title })}
              title={t.common.rename}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onEdit}
              disabled={editing}
              aria-label={fmt(t.prompts.edit.label, { title: prompt.title })}
              title={t.prompts.edit.open}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              <SquarePen className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void exportPromptPdf(prompt, t, toast)}
              aria-label={t.prompts.exportPdf}
              title={t.prompts.exportPdf}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              <FileDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={t.prompts.deleteLabel}
              title={t.common.delete}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
  );
}

/**
 * Makes a copy of the card's prompt: same text and project, nothing else — no history, no share link, no chat
 * (duplicate-saved-prompt.ts). The copy appears at the top of the list, the toast says so. While it is being written the
 * button rests, so a second click makes no second copy.
 */
function DuplicatePromptButton({
  prompt,
  userId,
  onDuplicate,
}: {
  prompt: ListedPrompt;
  userId: string;
  onDuplicate: (copy: ListedPrompt) => void;
}) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();
  const [duplicating, setDuplicating] = useState(false);

  async function duplicate() {
    setDuplicating(true);
    const written = await duplicateSavedPrompt(createClient(), {
      userId,
      title: prompt.title,
      content: prompt.content,
      projectId: prompt.projectId,
      suffix: t.prompts.duplicateSuffix,
    });
    setDuplicating(false);
    if (written.status !== "written") {
      toast({
        title: t.prompts.duplicateFailed,
        description: written.status === "full" ? t.prompts.duplicateFull : t.prompts.tryAgain,
        variant: "error",
      });
      return;
    }
    onDuplicate({
      id: written.id,
      title: written.title,
      content: prompt.content,
      createdAt: written.createdAt,
      projectId: prompt.projectId,
    });
    toast({ title: fmt(t.prompts.duplicated, { title: written.title }), variant: "success" });
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void duplicate()}
      disabled={duplicating}
      aria-label={fmt(t.prompts.duplicateLabel, { title: prompt.title })}
      title={t.prompts.duplicate}
      className="inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
    >
      <CopyPlus className="h-3.5 w-3.5" />
    </button>
  );
}
