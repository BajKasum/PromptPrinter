"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { useT } from "@/shared/i18n/provider";
import { createClient } from "@/shared/supabase/client";
import { openPromptHref } from "@/shared/lib/open-prompt";
import { importPromptFile, rejectBeforeReading } from "@/shared/lib/prompt-import";
import { saveImportedPrompt } from "@/features/prompts/lib/save-imported-prompt";
import { ImportFailed, ImportPreview, type ImportProblem } from "@/features/prompts/components/import-prompt-dialog";

type Opened = { ok: true; title: string; prompt: string } | { ok: false; reason: ImportProblem };

/**
 * "Import prompt" on /prompts and on a project's results page: a file becomes a preview, and only its button saves. The file stays in the browser, type and size are
 * checked before it is read (shared/lib/prompt-import.ts). Once saved, the page opens the new prompt in its list.
 */
export function ImportPrompt({ userId, projectId }: { userId: string; projectId?: string }) {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const firstRef = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<"full" | "failed" | null>(null);

  // The dialog only sets the focus when it opens; a file chosen in it swaps the content, and with it the focused button.
  useEffect(() => {
    if (opened) firstRef.current?.focus();
  }, [opened]);

  async function read(file: File): Promise<Opened> {
    const reason = rejectBeforeReading(file);
    if (reason) return { ok: false, reason };
    try {
      return importPromptFile(file.name, new Uint8Array(await file.arrayBuffer()), t.prompts.fallbackTitle);
    } catch {
      return { ok: false, reason: "unreadable" };
    }
  }

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await read(file);
    // Emptied, so the same file can be chosen again after it has been corrected.
    if (inputRef.current) inputRef.current.value = "";
    setSaveError(null);
    setOpened(result);
  }

  async function save(title: string, prompt: string) {
    setSaving(true);
    setSaveError(null);
    const result = await saveImportedPrompt(createClient(), { userId, projectId, title, prompt });
    setSaving(false);
    if (result.status !== "written") {
      setSaveError(result.status);
      return;
    }
    setOpened(null);
    router.replace(openPromptHref(result.id, projectId));
  }

  const close = () => {
    if (!saving) setOpened(null);
  };
  const pick = () => inputRef.current?.click();

  return (
    <>
      <Button variant="ghost" size="sm" className="shrink-0" onClick={pick}>
        <FileUp className="h-4 w-4" aria-hidden />
        {t.prompts.import.open}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".md,.txt,text/markdown,text/plain"
        aria-label={t.prompts.import.fileLabel}
        className="hidden"
        onChange={choose}
      />
      <Dialog
        open={opened !== null}
        onClose={close}
        label={opened?.ok === false ? t.prompts.import.failedTitle : t.prompts.import.open}
        initialFocusRef={firstRef}
      >
        {opened?.ok && (
          <ImportPreview file={opened} firstRef={firstRef} saving={saving} error={saveError} onSave={save} onCancel={close} />
        )}
        {opened?.ok === false && <ImportFailed reason={opened.reason} firstRef={firstRef} onPick={pick} onCancel={close} />}
      </Dialog>
    </>
  );
}
