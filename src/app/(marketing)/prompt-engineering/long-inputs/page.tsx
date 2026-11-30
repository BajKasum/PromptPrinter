import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter } from "@/features/marketing/components/guide/guide-compare";
import { LongLayout } from "@/features/marketing/components/guide/figures/long-layout";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("long-inputs");

export const metadata: Metadata = guideMetadata(chapter);

const TAGGED = `<offer name="A">
[paste offer A]
</offer>

<offer name="B">
[paste offer B]
</offer>

<instructions>
Compare the two offers for a small club. Use only what the offers say.
</instructions>

<question>
Which offer costs less over one year, and what does it leave out?
</question>`;

const QUOTE_FIRST = `First, copy the passages from the documents that matter for my question into <quotes> tags,
word for word. Then answer the question using only those quotes.
If the quotes don't answer it, say so.`;

function MarkParts() {
  return (
    <Section chapter={chapter} id="mark-parts">
      <p>
        Once you paste documents into a prompt, the model has to see where your material ends and your instructions
        begin. Headings or tags do that:
      </p>
      <ul>
        <li>
          Anthropic recommends XML-style tags with consistent, descriptive names, nested where the content is nested{" "}
          <Cite id="anthropic-best" />.
        </li>
        <li>
          OpenAI uses Markdown headings and lists for sections, and XML tags to mark where a document starts and ends{" "}
          <Cite id="openai-guide" />.
        </li>
        <li>
          For Gemini 3, Google asks you to pick one style and keep it throughout the prompt{" "}
          <Cite id="google-strategies" />.
        </li>
      </ul>
      <PromptBlock label="A long prompt with tags" text={TAGGED} />
    </Section>
  );
}

function Order() {
  return (
    <Section chapter={chapter} id="order">
      <p>
        Put long material near the top and your question after it. Anthropic reports that in its tests, queries at the
        end can improve response quality by up to 30%, especially with several documents{" "}
        <Cite id="anthropic-best" />. For Gemini 3, Google gives the same order and suggests a bridging phrase such as
        “Based on the information above” <Cite id="google-strategies" />. OpenAI&apos;s guide, by contrast, usually puts
        context near the end of a prompt, since it often changes from request to request <Cite id="openai-guide" />, so
        test both on your model.
      </p>
      <LongLayout />
      <p>
        For Gemini 3, Google puts the role, important constraints and the output format at the very start, above the
        documents, or in the system instruction <Cite id="google-strategies" />.
      </p>
    </Section>
  );
}

function QuoteFirst() {
  return (
    <Section chapter={chapter} id="quote-first">
      <p>
        With long documents, ask the model to copy out the relevant passages before it answers. Anthropic suggests this
        to focus on what matters <Cite id="anthropic-best" /> and to ground the answer in the actual text, which reduces
        invented claims <Cite id="anthropic-hallucinations" />.
      </p>
      <PromptBlock label="Quote, then answer" text={QUOTE_FIRST} />
      <FinnNote state="listening" title="Finn's tip">
        <p>Quotes are quick to check. Search for them in your document before you rely on the answer.</p>
      </FinnNote>
    </Section>
  );
}

function Shape() {
  return (
    <Section chapter={chapter} id="shape">
      <p>
        Name the format, and show it if it is unusual. Anthropic suggests saying what to do and matching the style of
        your prompt to the style you want back <Cite id="anthropic-best" />. When a program reads complex JSON, use the
        provider&apos;s structured output feature instead of describing it in prose <Cite id="google-strategies" />.
      </p>
      <BeforeAfter
        weak="Give me the dates from this contract."
        better={`List every date in the contract below as a table with the columns
Date, What happens and Clause number. Sort by date.
Write "none" if a column has no value.`}
      />
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="A long prompt needs a shape. Mark what is material and what is instruction, put them in a sensible order and say what should come back."
    >
      <MarkParts />
      <Order />
      <QuoteFirst />
      <Shape />
    </GuideChapterPage>
  );
}
