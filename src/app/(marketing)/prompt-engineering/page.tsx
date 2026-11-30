import type { Metadata } from "next";
import Link from "next/link";
import { GuideShell } from "@/features/marketing/components/guide/guide-shell";
import { guideIndexMetadata } from "@/features/marketing/lib/article-metadata";
import {
  GUIDE_CHAPTERS,
  GUIDE_INDEX,
  GUIDE_PARTS,
  guideHref,
  type GuideChapter,
} from "@/features/marketing/lib/guide-nav";
import { AnimatedMascot } from "@/shared/brand/animated-mascot";
import { Rise } from "@/shared/motion/rise";
import { cn } from "@/shared/lib/utils";

export const metadata: Metadata = guideIndexMetadata();

const IDEAS = [
  { title: "It only reads the page", text: "What you leave out, the model guesses. Usually towards the most ordinary answer." },
  { title: "Describe the result", text: "Say who it is for and what a good answer does, not only the topic." },
  { title: "Test, then change", text: "Run it, look at what came back and change one thing at a time." },
];

function ChapterCard({ chapter, number }: { chapter: GuideChapter; number: number }) {
  const head = (
    <>
      <span className="font-mono text-[12px] tabular-nums text-tertiary">{String(number).padStart(2, "0")}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium text-foreground">{chapter.title}</span>
        <span className="mt-1 block text-[14px] leading-[1.6] text-secondary">{chapter.summary}</span>
      </span>
      {chapter.draft && (
        <span className="h-fit rounded-full border border-border px-2 text-[10px] uppercase leading-5 tracking-[0.06em] text-tertiary">
          Soon
        </span>
      )}
    </>
  );

  return (
    <li className="border-b border-border py-5">
      {chapter.draft ? (
        <div className="flex gap-4">{head}</div>
      ) : (
        <Link href={guideHref(chapter.slug)} className="focus-glow flex gap-4 rounded-md">
          {head}
        </Link>
      )}
      <ul className="ml-9 mt-3 flex flex-wrap gap-1.5">
        {chapter.sections.map((section) => (
          <li key={section.id}>
            {chapter.draft ? (
              <span className="inline-block rounded-full border border-border px-2.5 py-1 text-[12px] text-tertiary">
                {section.title}
              </span>
            ) : (
              <Link
                href={`${guideHref(chapter.slug)}#${section.id}`}
                className="focus-glow inline-block rounded-full border border-border bg-surface-raised px-2.5 py-1 text-[12px] text-secondary transition-colors hover:border-border-strong hover:text-foreground"
              >
                {section.title}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function PromptingGuidePage() {
  return (
    <GuideShell current="Start here">
      <Rise>
        <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-accent-text">
              {GUIDE_INDEX.title}
            </p>
            <h1 className="text-balance text-[38px] font-semibold leading-[1.07] tracking-[-0.035em] text-foreground md:text-[52px]">
              Learn to write the prompt <span className="gradient-text">yourself.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-[1.65] text-secondary">
              Prompt engineering is telling a model what you want, checking what comes back and improving the
              instructions. {GUIDE_CHAPTERS.length} short chapters with pictures, templates and exercises, for any AI.
            </p>
          </div>
          <AnimatedMascot
            state="welcoming"
            motion="float"
            size={170}
            className="shrink-0 self-center"
            alt="Finn the dolphin waving hello"
          />
        </header>
      </Rise>

      <ul className="mt-10 grid gap-3 sm:grid-cols-3">
        {IDEAS.map((idea, index) => (
          <li key={idea.title} className="card-surface p-4">
            <p className="font-mono text-[11px] text-accent-text">{index + 1}</p>
            <p className="mt-1.5 text-[15px] font-semibold text-foreground">{idea.title}</p>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-secondary">{idea.text}</p>
          </li>
        ))}
      </ul>

      <section aria-labelledby="contents" className="mt-16">
        <h2 id="contents" className="text-[22px] font-semibold tracking-[-0.01em] text-foreground">
          Table of contents
        </h2>
        <p className="mt-2 text-[14.5px] leading-[1.6] text-secondary">
          Read it front to back, or jump straight to the part you need.
        </p>
        {GUIDE_PARTS.map((part, partIndex) => {
          const before = GUIDE_PARTS.slice(0, partIndex).reduce((sum, p) => sum + p.chapters.length, 0);
          return (
            <div key={part.title} className={cn("mt-8", partIndex === 0 && "mt-6")}>
              <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-tertiary">{part.title}</h3>
              <ol className="mt-3 border-t border-border">
                {part.chapters.map((chapter, index) => (
                  <ChapterCard key={chapter.slug} chapter={chapter} number={before + index + 1} />
                ))}
              </ol>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="where-from" className="mt-14 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 id="where-from" className="text-[17px] font-semibold text-foreground">
          Where this comes from
        </h2>
        <p className="mt-2 text-[14.5px] leading-[1.65] text-secondary">
          Each technique rests on the official prompting guides from Anthropic, OpenAI and Google, linked in the
          chapters. Where they disagree, the guide says so. Models change quickly, so test what you read on the model
          you use.
        </p>
        <p className="mt-3 text-[14.5px] leading-[1.65] text-secondary">
          Rather not write it yourself today? Finn asks one question and writes the prompt for you:{" "}
          <Link href="/signup" className="text-accent-text underline underline-offset-2">
            start a chat
          </Link>
          .
        </p>
      </section>
    </GuideShell>
  );
}
