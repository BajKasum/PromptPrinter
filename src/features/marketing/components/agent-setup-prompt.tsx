"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useCopyToClipboard } from "@/shared/lib/use-copy-to-clipboard";
import { Button } from "@/shared/ui/button";

/**
 * The button, one sentence and the prompt itself to unfold: nobody should paste something into their agent that they couldn't read
 * first. If copying fails, the prompt unfolds, so there is something to select.
 */
export function AgentSetupPrompt({ prompt, hint }: { prompt: string; hint: string }) {
  const { copied, failed, copy } = useCopyToClipboard(2000);
  const [open, setOpen] = useState(false);

  async function handleCopy() {
    if (!(await copy(prompt, { quiet: true }))) setOpen(true);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
      <Button size="lg" onClick={() => void handleCopy()} className="min-w-44">
        {copied ? (
          <Check className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        ) : (
          <Copy className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        )}
        {copied ? "Copied" : "Copy prompt"}
      </Button>
      <p className="mt-4 text-balance text-[16px] leading-[1.6] text-secondary">{hint}</p>
      <p role="status" className={failed ? "mt-2 text-[14.5px] leading-[1.6] text-destructive" : "sr-only"}>
        {failed ? "Copying didn't work. Select the prompt below and copy it yourself (Ctrl+C or ⌘C)." : ""}
        {copied ? "Prompt copied" : ""}
      </p>
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="mt-1 w-full">
        <summary className="focus-glow mx-auto w-fit cursor-pointer rounded-md px-2 py-2.5 text-[14px] font-medium text-foreground/80 transition-colors hover:text-foreground">
          Read the prompt first
        </summary>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-raised px-4 py-4 text-left font-mono text-[13px] leading-[1.65] text-foreground/85 md:px-5">
          {prompt}
        </pre>
      </details>
    </div>
  );
}
