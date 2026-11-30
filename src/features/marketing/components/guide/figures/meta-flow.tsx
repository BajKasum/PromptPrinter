import { Fragment } from "react";
import { ArrowRight } from "lucide-react";
import { Figure } from "@/features/marketing/components/guide/guide-blocks";
import { cn } from "@/shared/lib/utils";

// Der Weg eines Meta-Prompts: Meta-Prompt → Prompt → Ergebnis, dazwischen, was das Modell tut. Am Handy
// untereinander, ab `sm` nebeneinander.

const STEPS = [
  { name: "Meta-prompt", text: "“Write me a prompt that gets a good summary.”", then: "the model writes" },
  { name: "Prompt", text: "Instructions for your real task, with gaps to fill in.", then: "you run it" },
  { name: "Result", text: "The thing you actually wanted.", then: null },
];

export function MetaFlow() {
  return (
    <Figure caption="A meta-prompt produces a prompt. The prompt produces the result.">
      <ol className="m-0 flex list-none flex-col items-stretch gap-2 p-0 sm:flex-row">
        {STEPS.map((step, index) => (
          <Fragment key={step.name}>
            <li
              className={cn(
                "m-0 flex-1 rounded-xl border p-4",
                index === 1 ? "border-accent bg-accent-subtle" : "border-border bg-surface-raised"
              )}
            >
              <p className="mb-1.5 text-[14px] font-semibold text-foreground">{step.name}</p>
              <p className="mb-0 text-[13px] leading-[1.55] text-secondary">{step.text}</p>
            </li>
            {step.then && (
              <li aria-hidden className="m-0 flex items-center justify-center gap-1.5 text-tertiary sm:w-20 sm:flex-col">
                <ArrowRight className="size-5 rotate-90 text-accent-text sm:rotate-0" strokeWidth={1.8} />
                <span className="text-center text-[11px] leading-tight">{step.then}</span>
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </Figure>
  );
}
