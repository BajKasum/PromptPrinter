import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { VendorViews } from "@/features/marketing/components/guide/guide-compare";
import { Flow } from "@/features/marketing/components/guide/figures/flow";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("thinking");

export const metadata: Metadata = guideMetadata(chapter);

const REASONING = [
  { name: "Question", text: "A task with several moving parts." },
  { name: "Reasoning", text: "Work through the steps before answering.", focus: true },
  { name: "Check", text: "Compare the result with what was asked." },
  { name: "Answer", text: "Hand over the result." },
];

const SELF_CHECK = `[your task]

Before you answer, check your result against these points and fix anything that fails:
- [for example: every number appears in the material I gave you]
- [for example: no step assumes information I didn't give]
- [for example: the total matches the sum of the parts]`;

const CHECKABLE = `[your task]

Give the result first. Then, under "Why", list in a few short lines what it rests on:
the numbers you used, the passages you relied on and anything you are unsure about.`;

function Why() {
  return (
    <Section chapter={chapter} id="why">
      <p>
        Tasks with several steps (calculations, comparisons under constraints, debugging, planning) tend to gain from
        working through the middle before answering. For quick facts or simple rewrites it mostly adds time and cost.
        To rein in over-thinking, Anthropic suggests telling the model that thinking adds latency and is only worth it
        when it improves the answer <Cite id="anthropic-best" />.
      </p>
      <Flow steps={REASONING} caption="What you want a model to do on a hard task, whether or not you ask for it." />
    </Section>
  );
}

function ThinkingModels() {
  return (
    <Section chapter={chapter} id="thinking-models">
      <p>
        Reasoning or thinking models work through a problem internally before they reply. With them, the old trick of
        asking to “think step by step” is often unnecessary:
      </p>
      <VendorViews
        views={[
          { source: "openai-reasoning", advice: "Avoid chain-of-thought prompts: telling a reasoning model to think step by step is unnecessary and can even hinder it." },
          { source: "anthropic-best", advice: "A general instruction such as “think thoroughly” often works better than a hand-written step-by-step plan." },
          { source: "google-strategies", advice: "For Gemini 2.5 and 3, asking for visible steps is generally unnecessary; for heavy reasoning a nudge to think very hard can help, at the cost of more tokens." },
        ]}
      />
      <p>
        So describe the goal and the constraints clearly, and leave the route to the model. If you don&apos;t know
        whether your model thinks on its own, try both ways on the same task.
      </p>
    </Section>
  );
}

function SelfCheck() {
  return (
    <Section chapter={chapter} id="self-check">
      <p>
        End with a check that names what to verify. Anthropic suggests wording like “Before you finish, verify your
        answer against [test criteria]” and says it catches errors reliably, especially in code and maths. It also notes
        that one of its newer models checks its work unprompted and advises removing such lines there{" "}
        <Cite id="anthropic-best" />. See whether the line changes anything on your model.
      </p>
      <PromptBlock label="Ask for a self-check" text={SELF_CHECK} />
      <FinnNote state="researching" title="Finn's tip">
        <p>Vague checks (“make sure it&apos;s correct”) add little. Name two or three things that could actually be wrong.</p>
      </FinnNote>
    </Section>
  );
}

function ShowSteps() {
  return (
    <Section chapter={chapter} id="show-steps">
      <p>
        Ask for what you will actually check rather than the whole train of thought: the numbers used, the passages relied
        on or a short explanation, kept apart from the answer.
      </p>
      <PromptBlock label="Result first, then what it rests on" text={CHECKABLE} />
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="Some problems get better answers when the model works through them before it replies. Newer models often do that on their own, and the advice has changed with them."
    >
      <Why />
      <ThinkingModels />
      <SelfCheck />
      <ShowSteps />
    </GuideChapterPage>
  );
}
