import type { Metadata } from "next";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter } from "@/features/marketing/components/guide/guide-compare";
import { GapFill } from "@/features/marketing/components/guide/figures/gap-fill";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("how-models-read");

export const metadata: Metadata = guideMetadata(chapter);

function OnlyThePage() {
  return (
    <Section chapter={chapter} id="only-the-page">
      <p>
        Everything you know about a task (the reader, the deadline, what went wrong last time) stays in your head
        until you write it down. Unless a tool adds memory or files for you, a fresh chat starts with none of it.
      </p>
      <p>
        Anthropic suggests a simple test: show your prompt to a colleague who knows little about the task and ask them
        to follow it. If they would be confused, the model probably will be too <Cite id="anthropic-best" />.
      </p>
      <BeforeAfter
        weak="Summarise the meeting."
        better={`Summarise the notes below for a colleague who missed the meeting.
Five bullet points at most: decisions first, then open questions, then who does what next.

[paste the notes]`}
        why="The better version carries the reader, the shape and the material. The weak one leaves all three to chance."
      />
    </Section>
  );
}

function Gaps() {
  return (
    <Section chapter={chapter} id="gaps">
      <p>
        A model rarely stops to ask about what is missing. It fills the gap with something plausible, often the most
        ordinary option, and the result reads just as confidently. Google&apos;s advice is to give the model the
        information it needs instead of expecting it to have it already <Cite id="google-strategies" />.
      </p>
      <GapFill />
      <p>Two habits help:</p>
      <ul>
        <li>Say what you know, even the obvious parts. Obvious to you is not obvious on the page.</li>
        <li>
          Say what should happen when something is missing: <em>“If a detail isn&apos;t given, leave it in [square
          brackets] instead of guessing.”</em>
        </li>
      </ul>
    </Section>
  );
}

function Literal() {
  return (
    <Section chapter={chapter} id="literal">
      <p>
        Newer models stick closely to what you wrote. Anthropic describes its latest models as trained for precise
        instruction following <Cite id="anthropic-best" />. Ask whether something could be improved and you may get an
        answer to that question, not an improved version.
      </p>
      <BeforeAfter
        weak="Can you look at my cover letter?"
        better={`Rewrite the cover letter below so that it fits on one page.
Keep my facts, cut repetition and show me the complete new version.

[paste your letter]`}
        why="Name the action you want (rewrite, list, compare) and what to hand back."
      />
    </Section>
  );
}

function Reasons() {
  return (
    <Section chapter={chapter} id="reasons">
      <p>
        Tell the model what to do rather than what not to do, and give the reason behind an instruction. Anthropic
        recommends both: a reason lets the model apply the idea to cases you didn&apos;t list{" "}
        <Cite id="anthropic-best" />.
      </p>
      <BeforeAfter
        weak="Don't use bullet points. Never use jargon."
        better={`Write in short paragraphs, because this will be read aloud.
Use everyday words. If a technical term is needed, explain it once.`}
      />
    </Section>
  );
}

function Emphasis() {
  return (
    <Section chapter={chapter} id="emphasis">
      <p>
        Capital letters and words like CRITICAL or MUST are tempting when an instruction keeps being ignored. They can
        backfire: Anthropic notes that some of its newer models respond so strongly to such wording that they may
        over-use a tool, and suggests plain wording such as “Use this tool when…” instead of “CRITICAL: You MUST use
        this tool when…” <Cite id="anthropic-best" />. For Gemini 3, Google likewise advises being precise and direct,
        without overly persuasive language <Cite id="google-strategies" />.
      </p>
      <FinnNote state="thinking" title="Finn's tip">
        <p>
          If a rule really matters, say why it matters and where it applies. A reason gives the model something to work
          with; capital letters don&apos;t.
        </p>
      </FinnNote>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="A model can't read your mind, your files or your history. It works from the words in front of it, and five habits follow from that."
    >
      <OnlyThePage />
      <Gaps />
      <Literal />
      <Reasons />
      <Emphasis />
    </GuideChapterPage>
  );
}
