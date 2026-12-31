"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Copy, Languages, Loader2, X } from "lucide-react";
import { createClient } from "@/shared/supabase/client";
import { HoverPrefetchLink } from "@/shared/ui/hover-prefetch-link";
import { ScrollPre } from "@/shared/ui/scroll-region";
import { fillPlaceholders, findPlaceholders, type PlaceholderFill } from "@/shared/lib/placeholders";
import { openPromptHref } from "@/shared/lib/open-prompt";
import { UserError, failureText, readJson, readProblem } from "@/shared/lib/read-problem";
import { saveNewPrompt } from "@/shared/lib/save-new-prompt";
import { derivePromptTitle, TITLE_MAX } from "@/shared/lib/saved-prompts";
import { cutText } from "@/shared/lib/storable-text";
import { TRANSLATE_LANGUAGES, type TranslateLanguage } from "@/shared/lib/translate-prompt";
import { useCopyToClipboard } from "@/shared/lib/use-copy-to-clipboard";
import { cn } from "@/shared/lib/utils";
import { fmt } from "@/shared/i18n/format";
import { LOCALE_NAMES } from "@/shared/i18n/locales";
import { useT } from "@/shared/i18n/provider";

type State =
  | { step: "idle" }
  | { step: "running"; language: TranslateLanguage }
  | { step: "done"; language: TranslateLanguage; text: string }
  | { step: "failed"; message: string };

const SMALL =
  "touch-hit-y relative inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60";

// "Translate" at a finished prompt, in the chat and on a saved prompt's card (api/translate). The original stays untouched: the
// translation stands below it as a variant that can be copied or saved as a prompt of its own. Placeholders come back word for word,
// so what is filled in at the original goes into the translation as well.
export function PromptTranslation({
  prompt,
  fill,
  title,
  projectId,
  className,
  buttonClassName,
}: {
  prompt: string;
  /** What stands in the placeholder form of the original. */
  fill?: PlaceholderFill;
  /** Title of a saved prompt; the translation is saved under it with the language behind. Without it the title comes from the text. */
  title?: string;
  projectId?: string | null;
  className?: string;
  buttonClassName?: string;
}) {
  const t = useT();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ step: "idle" });
  const request = useRef<AbortController | null>(null);
  // Nobody sees the answer any more once this is gone, so the model stops too.
  useEffect(() => () => request.current?.abort(), []);

  async function translate(language: TranslateLanguage) {
    if (state.step === "running") return;
    const controller = new AbortController();
    request.current = controller;
    setState({ step: "running", language });
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, language }),
        signal: controller.signal,
      });
      if (!res.ok) throw await readProblem(res, t.translate.failed);
      const json = await readJson<{ translation?: string }>(res);
      if (!json?.translation) throw new UserError(t.translate.failed);
      setState({ step: "done", language, text: json.translation });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({
        step: "failed",
        message: failureText(err, { network: t.common.networkError, fallback: t.translate.failed }),
      });
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(SMALL, buttonClassName)}
      >
        <Languages className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
        {t.translate.button}
      </button>
      {/* Always there, so a screen reader hears the change. */}
      <p role="status" className="sr-only">
        {state.step === "running" && fmt(t.translate.running, { language: LOCALE_NAMES[state.language] })}
        {state.step === "done" && t.translate.done}
      </p>
      {open && (
        <div id={panelId} className="mt-1 px-2 pb-1">
          <LanguageChoice state={state} onChoose={(language) => void translate(language)} />
          {state.step === "failed" && (
            <p role="alert" className="mt-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
              {state.message}
            </p>
          )}
          {state.step === "done" && (
            <Translation
              key={`${state.language}:${state.text}`}
              text={state.text}
              language={state.language}
              fill={fill}
              title={title}
              projectId={projectId}
              onClose={() => setState({ step: "idle" })}
            />
          )}
        </div>
      )}
    </div>
  );
}

function LanguageChoice({ state, onChoose }: { state: State; onChoose: (language: TranslateLanguage) => void }) {
  const t = useT();
  const labelId = useId();
  const running = state.step === "running" ? state.language : null;
  const shown = state.step === "done" ? state.language : null;
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-wrap items-center gap-2">
      <span id={labelId} className="mr-1 text-[12.5px] text-secondary">
        {t.translate.choose}
      </span>
      {TRANSLATE_LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={language === shown}
          // Not `disabled`: that would drop the keyboard focus while the translation runs.
          aria-disabled={running !== null}
          onClick={() => onChoose(language)}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-surface px-3.5 text-[13px] text-foreground/90 transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50 sm:min-h-9",
            language === shown ? "border-accent-text" : "border-border",
            running !== null && "cursor-default",
            running !== null && running !== language && "opacity-60"
          )}
        >
          {running === language && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {LOCALE_NAMES[language]}
        </button>
      ))}
    </div>
  );
}

function Translation({
  text,
  language,
  fill,
  title,
  projectId,
  onClose,
}: {
  text: string;
  language: TranslateLanguage;
  fill?: PlaceholderFill;
  title?: string;
  projectId?: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const { copied, copy } = useCopyToClipboard();
  const heading = fmt(t.translate.title, { language: LOCALE_NAMES[language] });
  const shown = fill ? fillPlaceholders(text, fill.values, fill.skipped) : text;
  const action = "text-secondary hover:bg-surface-hover hover:text-foreground";
  return (
    <section aria-label={heading} className="mt-2 overflow-hidden rounded-lg border border-border-strong bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
        <span className="text-[13px] font-medium text-foreground/85">{heading}</span>
        <button type="button" onClick={onClose} aria-label={t.translate.close} title={t.translate.close} className={cn(SMALL, action)}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <p className="px-3 pt-2.5 text-[12px] text-secondary">
        {t.translate.hint}
        {findPlaceholders(text).length > 0 && ` ${t.translate.placeholders}`}
      </p>
      <div lang={language}>
        <ScrollPre
          label={heading}
          className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words px-3 py-3 font-mono text-[12.5px] leading-relaxed text-foreground/85 focus-visible:ring-inset"
        >
          {shown}
        </ScrollPre>
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-2">
        <button type="button" onClick={() => void copy(shown)} className={cn(SMALL, action)}>
          {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? t.common.copied : t.common.copy}
        </button>
        <SaveTranslation text={text} language={language} title={title} projectId={projectId} className={action} />
      </div>
    </section>
  );
}

/** "Letter to the landlord (Français)": the language survives the shortening, not the end of the title. */
function titleWithLanguage(title: string, language: TranslateLanguage): string {
  const suffix = ` (${LOCALE_NAMES[language]})`;
  if (title.length + suffix.length <= TITLE_MAX) return title + suffix;
  return `${cutText(title, TITLE_MAX - suffix.length - 1).trimEnd()}…${suffix}`;
}

/** Always a prompt of its own, with its placeholders, and without the chat: the next save there still offers the original's version. */
function SaveTranslation({
  text,
  language,
  title,
  projectId,
  className,
}: {
  text: string;
  language: TranslateLanguage;
  title?: string;
  projectId?: string | null;
  className: string;
}) {
  const t = useT();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (saving || savedId) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    const result = data.user
      ? await saveNewPrompt(supabase, {
          userId: data.user.id,
          projectId: projectId ?? undefined,
          title: title ? titleWithLanguage(title, language) : derivePromptTitle(text, t.prompts.fallbackTitle),
          prompt: text,
        })
      : ({ status: "signedOut" } as const);
    setSaving(false);
    if (result.status !== "written") {
      const messages = { full: t.prompts.import.full, failed: t.prompts.import.saveFailed, signedOut: t.chat.signInToSave };
      setError(messages[result.status]);
      return;
    }
    setSavedId(result.id);
    router.refresh();
  }

  const icon = saving ? (
    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
  ) : savedId ? (
    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
  ) : (
    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
  );
  return (
    <>
      {/* It stays after saving and is not `disabled`, so the keyboard focus has somewhere to be. */}
      <button type="button" onClick={() => void save()} aria-disabled={saving || savedId !== null} className={cn(SMALL, className)}>
        {icon}
        <span role="status">{saving ? t.chat.saving : savedId ? t.common.saved : t.translate.save}</span>
      </button>
      {savedId && (
        <HoverPrefetchLink
          href={openPromptHref(savedId, projectId ?? undefined)}
          className={cn(SMALL, "font-medium text-accent-text hover:bg-accent-subtle")}
        >
          {t.translate.open}
        </HoverPrefetchLink>
      )}
      {error && (
        <p role="alert" className="basis-full px-2 text-[13px] text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
