import type { Metadata } from "next";
import Link from "next/link";
import { Cite, FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { BeforeAfter } from "@/features/marketing/components/guide/guide-compare";
import { Flow } from "@/features/marketing/components/guide/figures/flow";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { guideChapter } from "@/features/marketing/lib/guide-nav";

const chapter = guideChapter("testing");

export const metadata: Metadata = guideMetadata(chapter);

const CASES = [
  { kind: "Typical", example: "A normal set of meeting notes.", watch: "Is every decision there?" },
  { kind: "Short", example: "Three lines, half of them abbreviations.", watch: "Does it invent detail to fill space?" },
  { kind: "Messy", example: "Two meetings pasted together.", watch: "Does it mix them up or say so?" },
  { kind: "Tricky", example: "Notes where a decision is reversed later.", watch: "Does it report the final one?" },
];

const LOOP = [
  { name: "Run", text: "All your cases, with the current prompt." },
  { name: "Compare", text: "Mark what misses the criteria.", then: "choose one" },
  { name: "Change", text: "One thing, aimed at one failure.", focus: true },
  { name: "Repeat", text: "Run every case again, not only the failed one." },
];

function Criteria() {
  return (
    <Section chapter={chapter} id="criteria">
      <p>
        Before you tune a prompt, write down what a good result does. Anthropic advises success criteria that are
        specific, measurable, achievable and relevant <Cite id="anthropic-success" />.
      </p>
      <BeforeAfter
        weak="A good summary."
        better={`At most five bullets. Every decision from the notes appears.
Nothing appears that isn't in the notes. Someone who wasn't there understands it.`}
      />
    </Section>
  );
}

function Cases() {
  return (
    <Section chapter={chapter} id="cases">
      <p>
        Collect a few inputs that look like real use, including awkward ones. Anthropic suggests tests that mirror your
        actual task and, where you can, grading them automatically <Cite id="anthropic-success" />. For a meeting-summary
        prompt, four cases could be:
      </p>
      <div className="relative mt-6 mb-6 overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="bg-surface text-foreground">
              <th scope="col" className="px-3 py-2.5 font-semibold">Case</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Input</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">What to watch</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((row) => (
              <tr key={row.kind} className="border-t border-border bg-surface-raised align-top text-secondary">
                <th scope="row" className="px-3 py-2.5 font-medium text-foreground">{row.kind}</th>
                <td className="px-3 py-2.5">{row.example}</td>
                <td className="px-3 py-2.5">{row.watch}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function OneChange() {
  return (
    <Section chapter={chapter} id="one-change">
      <p>
        If you change three things at once, you won&apos;t know which one helped. OpenAI advises tests and evaluation
        checks before changing prompts that are already in use <Cite id="openai-guide" />.
      </p>
      <Flow steps={LOOP} caption="A loop, not a line: stop when every case meets your criteria." />
      <FinnNote state="waiting" title="Finn's tip">
        <p>Run each case more than once. The same prompt can produce different answers, and one good run can be luck.</p>
      </FinnNote>
    </Section>
  );
}

function Versions() {
  return (
    <Section chapter={chapter} id="versions">
      <p>
        Keep each version with a short note on why you changed it, compare old and new on the same cases, and keep the
        winner. When you switch models, run the cases again: Anthropic advises testing a technique against your own
        evaluations before applying it to a different model <Cite id="anthropic-best" />.
      </p>
      <p>
        PromptPrinter keeps the versions of a <Link href="/docs/saved-prompts">saved prompt</Link> and shows what
        changed between them.
      </p>
    </Section>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="A prompt is finished when it works on your cases, not when it looks good. Testing is how you find out."
    >
      <Criteria />
      <Cases />
      <OneChange />
      <Versions />
    </GuideChapterPage>
  );
}
