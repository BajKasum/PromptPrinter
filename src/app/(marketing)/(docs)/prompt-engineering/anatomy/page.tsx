import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter } from "@/features/marketing/components/guide/guide-compare";
import { ANATOMY_PROMPT, PromptAnatomy } from "@/features/marketing/components/guide/figures/prompt-anatomy";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("anatomy");

export const metadata: Metadata = guideMetadata(chapter);

function Task() {
  return (
    <Section chapter={chapter} id="task">
      <p>
        Start with what you want done, as a verb and a result: write, compare, plan, check. Then say what the result is
        for. <em>“Compare these two phone plans”</em> is a task;{" "}
        <em>“…so I can choose one for a family of four”</em> is a goal, and it changes what a good answer looks like.
        Anthropic advises being explicit about the output you want, including any extra effort{" "}
        <Cite id="anthropic-best" />.
      </p>
      <BeforeAfter
        weak="Tell me about running."
        better={`Write a six-week plan that takes me from jogging 2 km to 5 km.
I can train three days a week, and my knees are sensitive.`}
      />
    </Section>
  );
}

function Context() {
  return (
    <Section chapter={chapter} id="context">
      <p>
        Context is what only you know: who reads the result, what happened before, what you have already tried and which
        material to use. Google&apos;s guide recommends supplying the information the model needs rather than assuming it
        has it <Cite id="google-strategies" />.
      </p>
      <ul>
        <li>
          <strong>Name the reader.</strong> A note for a new colleague differs from one for a customer.
        </li>
        <li>
          <strong>Paste the material.</strong> The text, table or error message beats a description of it.
        </li>
        <li>
          <strong>Keep private details out.</strong> Use [square brackets] for names, addresses and numbers, and fill
          them in yourself.
        </li>
      </ul>
    </Section>
  );
}

function Limits() {
  return (
    <Section chapter={chapter} id="limits">
      <p>
        Limits say what to do and what to avoid: length, tone, sources, topics to leave out, facts not to invent. Google
        lists constraints as part of a clear prompt, such as a length limit for a summary{" "}
        <Cite id="google-strategies" />. Phrase them as what to do where you can, and keep the don&apos;ts for the things
        that really matter.
      </p>
      <p>
        Check that your limits don&apos;t pull apart: “be thorough” and “three sentences” can&apos;t both win. OpenAI&apos;s
        GPT-5 guide says contradictions like this can hurt that model more than others <Cite id="openai-gpt5" />.
      </p>
    </Section>
  );
}

function Format() {
  return (
    <Section chapter={chapter} id="format">
      <p>
        Say what shape the answer should take: a table with named columns, a list, a letter, JSON or a single word.
        Google advises naming the format <Cite id="google-strategies" />, and Anthropic notes that the style of your
        prompt can nudge the style of the answer <Cite id="anthropic-best" />.
      </p>
      <BeforeAfter
        weak="Give me some dinner ideas."
        better={`Give me five vegetarian dinner ideas as a table with the columns
Dish, Time in minutes and Main ingredient. Under 40 minutes each.`}
      />
    </Section>
  );
}

function Role() {
  return (
    <Section chapter={chapter} id="role">
      <p>
        A role is a one-line job description: <em>“You are an editor who cuts without changing the meaning.”</em>{" "}
        Anthropic says that even a one-sentence role in the system prompt focuses behaviour and tone{" "}
        <Cite id="anthropic-best" />, and OpenAI&apos;s suggested layout for instructions starts with the assistant&apos;s
        identity <Cite id="openai-guide" />. Finn, PromptPrinter&apos;s assistant, builds a role or framing into its
        prompts too.
      </p>
      <FinnNote state="curious" title="Finn's tip">
        <p>
          A role adds a voice, not knowledge. A “world-class expert” still doesn&apos;t know your reader, so keep the
          context.
        </p>
      </FinnNote>
    </Section>
  );
}

function Assemble() {
  return (
    <Section chapter={chapter} id="assemble">
      <p>
        Here is a small task built from the parts. For longer instructions, OpenAI suggests sections in roughly this
        order: identity, instructions, examples, context <Cite id="openai-guide" />.
      </p>
      <PromptAnatomy />
      <PromptBlock label="The finished prompt" text={ANATOMY_PROMPT} />
      <p>
        You can write it as one paragraph just as well. What counts is that every part you need is there, and that
        nothing in it contradicts something else.
      </p>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="Most good prompts are built from the same few parts. You don't need all of them every time, but you should decide on each one."
    >
      <Task />
      <Context />
      <Limits />
      <Format />
      <Role />
      <Assemble />
    </GuideChapterPage>
  );
}
