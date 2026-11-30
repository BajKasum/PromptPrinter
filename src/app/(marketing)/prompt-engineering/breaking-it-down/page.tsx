import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { Flow } from "@/features/marketing/components/guide/figures/flow";
import { SplitCombine } from "@/features/marketing/components/guide/figures/split-combine";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("breaking-it-down");

export const metadata: Metadata = guideMetadata(chapter);

const CHAIN = [
  { name: "Facts", text: "Pull the facts out of your notes.", then: "check" },
  { name: "Outline", text: "Turn the facts into a structure.", then: "check" },
  { name: "Draft", text: "Write from the outline.", then: "check", focus: true },
  { name: "Edit", text: "Cut and polish." },
];

const STEP_ONE = `Read the notes below and list the facts a customer needs to know about the change.
Use only facts that are in the notes.

<notes>
[paste your notes]
</notes>`;

const STEP_TWO = `Turn this list of facts into an outline for an email to customers:
a subject line, three sections and a closing line.

<facts>
[paste the result of step 1]
</facts>`;

const REVIEW = `Review the draft below against these criteria. For each one, say pass or fail and quote
the sentence that decides it. Don't rewrite anything yet.

Criteria:
- [for example: the deadline is in the first two lines]
- [for example: nothing is promised that the notes don't support]

<draft>
[paste the draft]
</draft>`;

function OneJob() {
  return (
    <Section chapter={chapter} id="one-job">
      <p>
        Google recommends giving separate instructions their own prompts <Cite id="google-strategies" />. OpenAI&apos;s
        GPT-5 guide likewise reports the best results when separable tasks each get their own turn{" "}
        <Cite id="openai-gpt5" />. A prompt probably does too much when:
      </p>
      <ul>
        <li>it contains several “and then…” steps,</li>
        <li>different parts are meant for different readers, or</li>
        <li>you keep fixing one part of the answer and losing another.</li>
      </ul>
    </Section>
  );
}

function Chain() {
  return (
    <Section chapter={chapter} id="chain">
      <p>
        In a chain, the output of one prompt becomes the input of the next. The real gain is in between: you can read,
        correct and only then continue.
      </p>
      <Flow steps={CHAIN} caption="Each arrow is a chance to catch a mistake before it spreads." />
      <PromptBlock label="Step 1: facts" text={STEP_ONE} />
      <PromptBlock label="Step 2: outline" text={STEP_TWO} />
    </Section>
  );
}

function Revise() {
  return (
    <Section chapter={chapter} id="revise">
      <p>
        The most common chain, according to Anthropic, is self-correction: generate a draft, have the model review it
        against criteria, then refine it based on the review <Cite id="anthropic-best" />. Give the review its own
        prompt with the criteria, so the model judges the draft instead of defending it.
      </p>
      <PromptBlock label="Review prompt" text={REVIEW} />
      <p>In a third prompt, ask for a revision that fixes only the failed points.</p>
      <FinnNote state="explaining" title="Finn's tip">
        <p>Run the review in a new chat. Without the history, the draft gets read on its own merits.</p>
      </FinnNote>
    </Section>
  );
}

function Combine() {
  return (
    <Section chapter={chapter} id="combine">
      <p>
        For large material, work on the parts separately and combine at the end. Google describes this as running
        operations on different parts of the data in parallel and aggregating the results{" "}
        <Cite id="google-strategies" />.
      </p>
      <SplitCombine />
      <p>Ask every part for the same format. Otherwise the combining step has to guess how the pieces fit.</p>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="A prompt that asks for research, a decision, a draft and a polish in one go often gets a bit of each. Split the work, and each step is easier to check."
    >
      <OneJob />
      <Chain />
      <Revise />
      <Combine />
    </GuideChapterPage>
  );
}
