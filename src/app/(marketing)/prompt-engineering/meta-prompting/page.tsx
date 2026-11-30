import type { Metadata } from "next";
import { Checklist, Cite, Exercise, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { Flow } from "@/features/marketing/components/guide/figures/flow";
import { MetaPyramid } from "@/features/marketing/components/guide/figures/meta-pyramid";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("meta-prompting");

export const metadata: Metadata = guideMetadata(chapter);

const WRITE_PROMPT = `I want a prompt that I can reuse. Write the prompt, not the answer to the task.

Task: [what the prompt should get done]
Reader: [who reads the result]
A good result: [two to four things it must do]
Avoid: [limits, topics, tone]
Material I will paste in each time: [for example an email, a table or a file]

Before you write it, ask me in one message about anything important that is missing, four questions at most.
Then give me the prompt in a code block, with [square brackets] wherever I have to fill something in.
Do not invent facts about me or my reader, and do not ask for names or contact details.`;

const REPAIR_PROMPT = `Here is a prompt I use, the result it gave and what I wanted instead.

<prompt>
[paste your prompt]
</prompt>

<result>
[paste what came out]
</result>

I wanted: [describe the better result]

Which few phrases would you add to the prompt, or remove from it, so that it does what I wanted?
Keep everything else as it is, and explain each change in one sentence.`;

const META_FLOW = [
  { name: "Meta-prompt", text: "“Write me a prompt that gets a good summary.”", then: "the model writes" },
  { name: "Prompt", text: "Instructions for your real task, with gaps to fill in.", then: "you run it", focus: true },
  { name: "Result", text: "The thing you actually wanted." },
];

function WhatItIs() {
  return (
    <Section chapter={chapter} id="what">
      <p>
        Usually you write a prompt and the model produces a result. In meta-prompting you step back one level: you ask a
        model for the instructions, or for feedback on yours, and then run those instructions on your real task.
      </p>
      <Flow steps={META_FLOW} caption="A meta-prompt produces a prompt. The prompt produces the result." />
      <p>
        The model makers describe this themselves. Anthropic points to a recipe that drafts a prompt from a description
        of your task <Cite id="anthropic-overview" />. OpenAI describes using a model as its own prompter{" "}
        <Cite id="openai-gpt5" /> and shows how its prompt optimiser reworks existing prompts{" "}
        <Cite id="openai-optimizer" />.
      </p>
    </Section>
  );
}

function Pyramid() {
  return (
    <Section chapter={chapter} id="pyramid">
      <p>
        Meta-prompting sits near the top of a small pyramid. It can only be as good as the two levels underneath it, and
        it needs the one above to prove itself.
      </p>
      <MetaPyramid />
      <ul>
        <li>
          <strong>Goal.</strong> Decide what a good result does before you ask anyone for a prompt. Anthropic advises
          settling success criteria, and a way to test them, before you tune a prompt{" "}
          <Cite id="anthropic-overview" />.
        </li>
        <li>
          <strong>Draft.</strong> Write a rough version yourself. It doesn&apos;t have to be good. It shows the model
          what you mean, and it shows you what the model changed.
        </li>
        <li>
          <strong>Meta-prompt.</strong> Now ask for a critique or a rewrite, measured against your goal.
        </li>
        <li>
          <strong>Test.</strong> Run the old and the new prompt on the same real inputs and keep what scores better.
          Anthropic shows how to make that comparison measurable <Cite id="anthropic-success" />.
        </li>
      </ul>
    </Section>
  );
}

function FirstDraft() {
  return (
    <Section chapter={chapter} id="draft">
      <p>
        No draft yet? Describe the task and your criteria and ask for the prompt, not the answer. The template below asks
        the model to put its questions first, so it doesn&apos;t fill the gaps with guesses.
      </p>
      <PromptBlock label="Meta-prompt: write a prompt" text={WRITE_PROMPT} />
      <h3>Why those lines are there</h3>
      <ul>
        <li>
          <strong>“Write the prompt, not the answer”</strong> stops the model from simply doing the task.
        </li>
        <li>
          <strong>“Before you write it, ask me”</strong> turns guesses into questions. Finn, the assistant in PromptPrinter,
          works this way too: the open questions in one message, then the prompt.
        </li>
        <li>
          <strong>Square brackets</strong> keep personal details out until you fill them in yourself.
        </li>
      </ul>
    </Section>
  );
}

function Repair() {
  return (
    <Section chapter={chapter} id="repair">
      <p>
        Meta-prompting pays off most when a prompt <em>almost</em> works. Hand over three things: the prompt, what came
        out and what you wanted. Then ask for the smallest change. OpenAI&apos;s GPT-5 guide suggests asking which
        phrases to add or remove to get the behaviour you want, while keeping the rest of the prompt intact{" "}
        <Cite id="openai-gpt5" />.
      </p>
      <PromptBlock label="Meta-prompt: repair a prompt" text={REPAIR_PROMPT} />
      <p>Small changes keep you in charge: you can see what moved, test it, and undo it if it made things worse.</p>
    </Section>
  );
}

function CheckResult() {
  return (
    <Section chapter={chapter} id="check">
      <p>A rewrite can read beautifully and still be worse. Before you use it, check:</p>
      <Checklist
        items={[
          "Does it ask for something you never wanted?",
          "Does it invent facts about you, your project or your reader?",
          <>
            Do any instructions contradict each other, or contradict an example? These are among the problems the prompt
            optimiser is meant to remove <Cite id="openai-optimizer" />.
          </>,
          "Is it longer without being clearer?",
          "Is the output format still the one you need?",
          "Does it beat your old prompt on the same two or three real inputs?",
        ]}
      />
      <FinnNote state="researching" title="Finn's tip">
        <p>
          Show the new prompt to a colleague who knows little about the task. If they would be confused, the model probably
          will be too <Cite id="anthropic-best" />. A line you can&apos;t explain is a line to cut.
        </p>
      </FinnNote>
    </Section>
  );
}

function Practice() {
  return (
    <Section chapter={chapter} id="practice">
      <Exercise
        title="Repair a prompt that let you down"
        answerLabel="What to look for"
        answer={
          <ul>
            <li>The suggested changes are small, and you agree with the reason given for each.</li>
            <li>The result changed where you expected it to, and nothing else got worse.</li>
            <li>If nothing improved, the goal was probably unclear: go back to the bottom of the pyramid.</li>
          </ul>
        }
      >
        <p>
          Take a prompt you used recently that gave a weak result. Fill in the repair template. Before you run the new
          version, write down what you expect to change.
        </p>
      </Exercise>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      hideScene
      intro="Meta-prompting means asking a model to write, critique or repair a prompt for you. It saves real time, as long as you still decide what good looks like."
    >
      <WhatItIs />
      <Pyramid />
      <FirstDraft />
      <Repair />
      <CheckResult />
      <Practice />
    </GuideChapterPage>
  );
}
