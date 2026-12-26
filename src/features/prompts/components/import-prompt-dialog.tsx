"use client";

import { useId, useState, type RefObject } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { ScrollPre } from "@/shared/ui/scroll-region";
import { fmt } from "@/shared/i18n/format";
import { useLocale, useT } from "@/shared/i18n/provider";
import { LOCALE_TAGS } from "@/shared/i18n/locales";
import { MAX_ASSISTANT_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { MAX_IMPORT_BYTES, type ImportFailure } from "@/shared/lib/prompt-import";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";

/** Why there is no preview; `unreadable`: the browser couldn't read the file. */
export type ImportProblem = ImportFailure | "unreadable";

const FOOTER = "flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-4";
const FIELD =
  "h-10 w-full rounded-lg border border-border bg-background px-3 text-[13.5px] text-foreground transition-colors focus:border-ring focus:outline-hidden focus:ring-2 focus:ring-ring/20";

/** What will be saved: the title to change and the text as plain text. Without a title nothing can be saved. */
export function ImportPreview({
  file,
  firstRef,
  saving,
  error,
  onSave,
  onCancel,
}: {
  file: { title: string; prompt: string };
  firstRef: RefObject<HTMLElement | null>;
  saving: boolean;
  /** The last attempt to save; `full`: the account takes no more prompts. */
  error: "full" | "failed" | null;
  onSave: (title: string, prompt: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const titleId = useId();
  const [title, setTitle] = useState(file.title);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && !saving) onSave(title, file.prompt);
      }}
    >
      <div className="space-y-4 p-5">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">{t.prompts.import.open}</h2>
          <p className="mt-1 text-[13px] text-secondary">{t.prompts.import.hint}</p>
        </div>
        <div>
          <label htmlFor={titleId} className="mb-1.5 block text-[12.5px] font-medium text-foreground">
            {t.prompts.import.titleField}
          </label>
          <input
            ref={firstRef as RefObject<HTMLInputElement | null>}
            id={titleId}
            value={title}
            maxLength={TITLE_MAX}
            readOnly={saving}
            onChange={(e) => setTitle(e.target.value)}
            className={FIELD}
          />
        </div>
        <ScrollPre
          label={t.prompts.import.preview}
          className="max-h-[38vh] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 font-mono text-[12.5px] leading-relaxed text-foreground"
        >
          {file.prompt}
        </ScrollPre>
        {error && (
          <p role="alert" className="text-[13px] text-destructive">
            {error === "full" ? t.prompts.import.full : t.prompts.import.saveFailed}
          </p>
        )}
      </div>
      <div className={FOOTER}>
        <Button variant="ghost" onClick={onCancel} disabled={saving} type="button">
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={saving || !title.trim()}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {saving ? t.prompts.import.saving : t.common.save}
        </Button>
      </div>
    </form>
  );
}

/** Why the file can't be imported, with the way to another one. */
export function ImportFailed({
  reason,
  firstRef,
  onPick,
  onCancel,
}: {
  reason: ImportProblem;
  firstRef: RefObject<HTMLElement | null>;
  onPick: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const vars = {
    size: `${MAX_IMPORT_BYTES / 1024} KB`,
    chars: MAX_ASSISTANT_MESSAGE_CHARS.toLocaleString(LOCALE_TAGS[locale].intl),
  };

  return (
    <>
      <div className="p-5">
        <h2 className="text-[15px] font-semibold text-foreground">{t.prompts.import.failedTitle}</h2>
        <p role="alert" className="mt-1 text-[13px] text-secondary">
          {fmt(t.prompts.import.failures[reason], vars)}
        </p>
      </div>
      <div className={FOOTER}>
        <Button variant="ghost" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button ref={firstRef as RefObject<HTMLButtonElement | null>} onClick={onPick}>
          {t.prompts.import.otherFile}
        </Button>
      </div>
    </>
  );
}
