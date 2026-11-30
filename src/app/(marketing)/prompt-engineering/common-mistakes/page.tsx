import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter } from "@/features/marketing/components/guide/guide-compare";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter, guideHref } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("common-mistakes");

export const metadata: Metadata = guideMetadata(chapter);

function Mistake({ id, weak, better, children }: { id: string; weak: string; better: string; children: ReactNode }) {
  return (
    <Section chapter={chapter} id={id}>
      <p>{children}</p>
      <BeforeAfter weak={weak} better={better} />
    </Section>
  );
}

function Wording() {
  return (
    <>
      <Mistake
        id="vague"
        weak="Improve my CV."
        better={`Tighten the CV below for a first job in retail: one page, strongest experience first,
every bullet starting with a verb. Don't add anything I haven't written.`}
      >
        A goal like “make it better” gives the model nothing to aim at. Say what better means for this reader.
      </Mistake>
      <Mistake
        id="missing"
        weak="Write a reply to this complaint."
        better={`Write a reply to the complaint below. We're a small bakery, and the order was late
because an oven broke. Apologise once, offer a refund of [amount], stay warm, under 120 words.`}
      >
        The model doesn&apos;t know your business, your reader or what you can offer. Without that, it writes the reply
        any company could send.
      </Mistake>
    </>
  );
}

function Rules() {
  return (
    <>
      <Mistake
        id="conflicts"
        weak="Be very detailed and thorough. Answer in two sentences."
        better="Answer in two sentences. If there is an important caveat, add it as a third."
      >
        Two rules that pull apart leave the model to untangle them. OpenAI&apos;s GPT-5 guide says contradictory or vague
        instructions can hurt that model more than others, because it spends reasoning trying to reconcile them{" "}
        <Cite id="openai-gpt5" />.
      </Mistake>
      <Mistake
        id="negatives"
        weak="Don't be formal. Don't use lists. Don't write too much. Don't sound like an advert."
        better={`Write the way you'd talk to a neighbour: two short paragraphs, plain words,
one clear suggestion at the end.`}
      >
        A long list of don&apos;ts leaves the model guessing what you do want. Anthropic advises saying what to do
        instead <Cite id="anthropic-best" />.
      </Mistake>
    </>
  );
}

function Everything() {
  return (
    <Section chapter={chapter} id="everything">
      <p>
        One giant request often gets shallow answers. Split it, as described in{" "}
        <Link href={guideHref("breaking-it-down")}>Breaking a task into steps</Link>.
      </p>
      <BeforeAfter
        weak="Research the market, write a business plan, suggest a logo and make a marketing calendar."
        better={`List the ten questions a business plan for [your idea] has to answer.
I'll answer them, then we write the plan section by section.`}
      />
    </Section>
  );
}

function Facts() {
  return (
    <>
      <Section chapter={chapter} id="invented">
        <p>
          When facts are missing, a model may fill them in with something that sounds right. Give it permission to say it
          doesn&apos;t know, and ask it to quote its source <Cite id="anthropic-hallucinations" />.
        </p>
        <BeforeAfter
          weak="What did our supplier promise about delivery?"
          better={`Using only the emails below: what did the supplier promise about delivery?
Quote the sentence. If none says anything about it, answer "not stated".

[paste the emails]`}
        />
        <FinnNote state="sad" title="Finn's tip">
          <p>Even with these lines, check important facts yourself. A confident answer is not a verified one.</p>
        </FinnNote>
      </Section>
      <Section chapter={chapter} id="private">
        <p>
          With a hosted model, your prompt leaves your computer. Leave out what you wouldn&apos;t send to a stranger and
          use placeholders; you can fill them in after you copy the result.
        </p>
        <BeforeAfter
          weak="Write to Alex Example, 1 Sample Road, about their unpaid invoice. My account number is 0000 0000."
          better={`Write a polite reminder about an unpaid invoice to [name].
Leave [invoice number], [amount] and [due date] as gaps.`}
        />
      </Section>
    </>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="Most weak results trace back to a handful of habits. Here they are, each with a fix you can copy."
    >
      <Wording />
      <Rules />
      <Everything />
      <Facts />
    </GuideChapterPage>
  );
}
