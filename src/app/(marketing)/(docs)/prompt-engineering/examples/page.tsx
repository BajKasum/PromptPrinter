import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter, VendorViews } from "@/features/marketing/components/guide/guide-compare";
import { ExampleRange } from "@/features/marketing/components/guide/figures/example-range";
import { PromptBlock } from "@/features/marketing/components/guide/prompt-block";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("examples");

export const metadata: Metadata = guideMetadata(chapter);

const SORTING_PROMPT = `Label each message as question, complaint or praise.

<examples>
<example>
Message: When does the shop open on Saturdays?
Label: question
</example>
<example>
Message: love the new packaging!!
Label: praise
</example>
<example>
Message: Great service, but why was I charged twice?
Label: complaint
</example>
<example>
Message: Third time my parcel arrived damaged.
Label: complaint
</example>
</examples>

Message: [paste the message]
Label:`;

function When() {
  return (
    <Section chapter={chapter} id="when">
      <p>
        Reach for examples when you care about form: the exact layout of an entry, the voice of a post, which cases
        belong to which category. Anthropic calls them a reliable way to steer format, tone and structure{" "}
        <Cite id="anthropic-best" />, and Google names showing the response format as one of their main jobs{" "}
        <Cite id="google-strategies" />.
      </p>
      <BeforeAfter
        weak="Rewrite these product names in our style."
        better={`Rewrite the product names in the same style as these:

In: blue kettle, 1.7 litres
Out: Kettle · Blue · 1.7 L

In: steel pan 24 cm
Out: Pan · Steel · 24 cm

In: [your list]`}
      />
    </Section>
  );
}

function GoodSet() {
  return (
    <Section chapter={chapter} id="good-set">
      <p>
        Anthropic recommends three to five examples that are relevant and varied, wrapped in <code>{"<example>"}</code>{" "}
        tags so the model doesn&apos;t mistake them for instructions <Cite id="anthropic-best" />. OpenAI suggests
        covering a range of inputs and showing the outputs you want <Cite id="openai-guide" />, and Google advises one
        identical layout for every example <Cite id="google-strategies" />.
      </p>
      <ExampleRange />
      <PromptBlock label="Examples inside a prompt" text={SORTING_PROMPT} />
    </Section>
  );
}

function Traps() {
  return (
    <Section chapter={chapter} id="traps">
      <ul>
        <li>
          <strong>All examples look alike.</strong> The model copies what they share: length, topic, opening words.
          Vary them on purpose.
        </li>
        <li>
          <strong>A mistake gets copied faithfully.</strong> Proofread examples more carefully than instructions.
        </li>
        <li>
          <strong>Examples that disagree with the instructions.</strong> OpenAI warns, for its reasoning models, that
          mismatches between the two may produce poor results <Cite id="openai-reasoning" />.
        </li>
        <li>
          <strong>Too many of them.</strong> Google warns that with too many examples a model may stick too closely to
          them (overfitting) <Cite id="google-strategies" />.
        </li>
        <li>
          <strong>Real people in the examples.</strong> Swap real names and numbers for invented ones.
        </li>
      </ul>
      <FinnNote state="organizing" title="Finn's tip">
        <p>Read your examples without the instructions. If someone could guess the task from them, they&apos;re good.</p>
      </FinnNote>
    </Section>
  );
}

function ZeroShot() {
  return (
    <Section chapter={chapter} id="zero-shot">
      <p>
        A prompt without examples is called <em>zero-shot</em>, one with a few is <em>few-shot</em>. Here the guides
        disagree, so test it on your model.
      </p>
      <VendorViews
        views={[
          { source: "google-strategies", advice: "Recommends always including a few examples; prompts without them are likely to work less well." },
          { source: "openai-reasoning", advice: "For reasoning models, try without examples first and add some only if needed, matching the instructions closely." },
          { source: "anthropic-best", advice: "Three to five relevant, varied examples are a reliable way to steer format and tone." },
        ]}
      />
      <p>
        A practical order: write the instruction, run it on a few real inputs, and add examples where the output misses.
        Then you know what each example is there to fix.
      </p>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="An example shows what words struggle to describe: a tone, a layout, a level of detail. It also carries everything else in it, which is where the trouble starts."
    >
      <When />
      <GoodSet />
      <Traps />
      <ZeroShot />
    </GuideChapterPage>
  );
}
