"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { fmt } from "@/shared/i18n/format";
import { useT } from "@/shared/i18n/provider";
import type { PromptTag } from "@/shared/lib/prompt-tags";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Dialog } from "@/shared/ui/dialog";
import { usePromptTags } from "@/features/prompts/components/prompt-tags-provider";
import { TagChip } from "@/features/prompts/components/tag-chip";
import { TagForm } from "@/features/prompts/components/tag-form";

const ICON_BUTTON = "inline-flex items-center justify-center rounded-md p-1.5 text-tertiary transition-colors hover:bg-surface-hover";

/** All tags of the account: create, rename, recolour, delete. */
export function TagManager({ open, onClose, onRemoved }: { open: boolean; onClose: () => void; onRemoved: (id: string) => void }) {
  const t = useT();
  return (
    <Dialog open={open} onClose={onClose} label={t.tags.manage}>
      <TagManagerBody onClose={onClose} onRemoved={onRemoved} />
    </Dialog>
  );
}

function TagManagerBody({ onClose, onRemoved }: { onClose: () => void; onRemoved: (id: string) => void }) {
  const t = useT();
  const router = useRouter();
  const account = usePromptTags();
  /** The id of the tag whose form is open, "new" for a new one. */
  const [form, setForm] = useState<string | null>(null);
  const [removing, setRemoving] = useState<PromptTag | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!account) return null;
  const { tags, create, update, remove } = account;

  const written = () => {
    setForm(null);
    router.refresh();
    return null;
  };

  async function confirmRemove(tag: PromptTag) {
    setBusy(true);
    const problem = await remove(tag.id);
    setBusy(false);
    setRemoving(null);
    setFailed(problem !== null);
    if (!problem) onRemoved(tag.id);
  }

  return (
    <div className="max-h-[80vh] space-y-3 overflow-y-auto p-5">
      <h2 className="text-[15px] font-semibold text-foreground">{t.tags.manage}</h2>
      {tags.length === 0 && form !== "new" && <p className="text-[13px] text-secondary">{t.tags.none}</p>}
      {failed && (
        <p role="alert" className="text-[13px] text-destructive">
          {t.tags.problems.failed}
        </p>
      )}
      <ul className="space-y-2">
        {tags.map((tag) => (
          <li key={tag.id}>
            {form === tag.id ? (
              <TagForm tag={tag} onCancel={() => setForm(null)} onSave={async (draft) => (await update(tag.id, draft)) ?? written()} />
            ) : (
              <div className="flex items-center justify-between gap-2">
                <TagChip tag={tag} />
                <span className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => setForm(tag.id)} aria-label={fmt(t.tags.edit, { name: tag.name })} className={ICON_BUTTON}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setRemoving(tag)} aria-label={fmt(t.tags.remove, { name: tag.name })} className={ICON_BUTTON}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {form === "new" ? (
        <TagForm
          onCancel={() => setForm(null)}
          onSave={async (draft) => {
            const made = await create(draft);
            return typeof made === "string" ? made : written();
          }}
        />
      ) : (
        <Button type="button" size="sm" variant="ghost" onClick={() => setForm("new")}>
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t.tags.add}
        </Button>
      )}
      <div className="flex justify-end border-t border-border pt-3">
        <Button type="button" size="sm" onClick={onClose}>
          {t.common.close}
        </Button>
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t.tags.removeTitle}
        description={fmt(t.tags.removeBody, { name: removing?.name ?? "" })}
        confirmLabel={t.common.delete}
        busyLabel={t.common.deleting}
        busy={busy}
        onConfirm={() => removing && void confirmRemove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
