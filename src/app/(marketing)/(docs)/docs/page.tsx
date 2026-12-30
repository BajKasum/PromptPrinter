import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DocsPage } from "@/features/marketing/components/docs/docs-page";
import { DOCS_PARTS, DOCS_PATH } from "@/features/marketing/lib/docs-area";
import { GUIDE_CHAPTERS, GUIDE_PARTS, GUIDE_PATH, guideHref, guidePosition } from "@/features/marketing/lib/guide-nav";
import { AnimatedMascot } from "@/shared/brand/animated-mascot";
import { DOCS_GROUPS, DOCS_ORDER, docHref, docStep } from "@/shared/lib/docs-nav";
import { pageMetadata } from "@/shared/lib/page-metadata";
import { FadeIn } from "@/shared/motion/fade-in";
import { Rise } from "@/shared/motion/rise";

export const metadata: Metadata = pageMetadata({
  title: "Docs: prompting guide and help",
  description:
    "Learn to write good prompts yourself with the prompting guide, and look up how PromptPrinter works: chat with Finn, projects, files, API keys and self-hosting.",
  path: DOCS_PATH,
});

const groupTitle = "font-mono text-[11px] uppercase tracking-[0.08em] text-tertiary";
const partTitle = "text-[24px] font-semibold tracking-[-0.015em] text-foreground";
const partIntro = "mt-2 max-w-2xl text-[15.5px] leading-[1.65] text-secondary";
const outroLink = "text-accent-text underline underline-offset-2";

/** The guide in brief: its groups side by side, the summaries stand on its own start page. */
function GuidePart() {
  return (
    <section aria-labelledby="guide" className="card-surface mt-12 p-6 md:p-8">
      <h2 id="guide" className={partTitle}>
        {DOCS_PARTS.guide}
      </h2>
      <p className={partIntro}>
        {GUIDE_CHAPTERS.length} short chapters on writing a good prompt yourself, for any AI, with templates, exercises
        and the sources behind them.
      </p>
      <div className="mt-7 grid gap-7 md:grid-cols-3">
        {GUIDE_PARTS.map((group) => (
          <div key={group.title}>
            <h3 className={groupTitle}>{group.title}</h3>
            <ul className="mt-2">
              {group.chapters.map((chapter) => (
                <li key={chapter.slug}>
                  <Link
                    href={guideHref(chapter.slug)}
                    className="focus-glow flex items-baseline gap-2.5 rounded-md py-1.5 text-[15px] leading-snug text-secondary transition-colors hover:text-foreground max-lg:py-2.5"
                  >
                    <span aria-hidden className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-tertiary">
                      {guidePosition(chapter.slug)}
                    </span>
                    {chapter.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Link
        href={GUIDE_PATH}
        className="focus-glow mt-6 inline-flex items-center gap-1.5 rounded-sm py-1 text-[15px] font-medium text-accent-text"
      >
        Start with the guide
        <ArrowRight aria-hidden className="h-4 w-4" strokeWidth={1.8} />
      </Link>
    </section>
  );
}

function HelpPart() {
  return (
    <section aria-labelledby="help" className="mt-16">
      <h2 id="help" className={partTitle}>
        {DOCS_PARTS.help}
      </h2>
      <p className={partIntro}>
        {DOCS_ORDER.length} short articles, from signing up to running it yourself. Read them in order, or jump straight
        to whatever you&apos;re stuck on.
      </p>
      {DOCS_GROUPS.map((group) => (
        <FadeIn key={group.title} className="mt-8">
          <h3 className={groupTitle}>{group.title}</h3>
          <ul className="mt-3 border-t border-border">
            {group.articles.map((article) => (
              <li key={article.slug} className="border-b border-border">
                <Link
                  href={docHref(article.slug)}
                  className="focus-glow group flex gap-4 rounded-md py-5 transition-colors hover:bg-surface/60"
                >
                  <span className="mt-1 w-6 shrink-0 font-mono text-[12px] tabular-nums text-tertiary transition-colors group-hover:text-accent-text">
                    {String(docStep(article.slug)).padStart(2, "0")}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-medium text-foreground">{article.title}</span>
                    <span className="mt-1 block text-[14px] leading-[1.6] text-secondary">{article.summary}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </FadeIn>
      ))}
    </section>
  );
}

// Where to go next, below both parts.
function Outro() {
  return (
    <FadeIn className="mt-12 max-w-3xl space-y-3 text-[14px] leading-[1.6] text-secondary">
      <p>
        Not sure yet whether you need this? The{" "}
        <Link href="/compare" className={outroLink}>
          comparisons
        </Link>{" "}
        show when PromptPrinter is worth it and when it isn&apos;t. What an AI needs from you for a letter, a website, a
        database, a security review or a study plan is covered under{" "}
        <Link href="/tasks" className={outroLink}>
          Tasks
        </Link>
        .
      </p>
      <p>
        Curious what has changed lately? The{" "}
        <Link href="/whats-new" className={outroLink}>
          What&apos;s new
        </Link>{" "}
        page lists it in plain English, newest first.
      </p>
      <p>
        Can&apos;t find something, or spotted a mistake?{" "}
        <Link href="/contact" className={outroLink}>
          Write to me
        </Link>
        , and I&apos;ll look into it.
      </p>
    </FadeIn>
  );
}

export default function DocsIndexPage() {
  return (
    <DocsPage>
      <Rise>
        <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-accent-text">Docs</p>
            <h1 className="text-balance text-[38px] font-semibold leading-[1.05] tracking-[-0.04em] text-foreground md:text-[56px]">
              Write better prompts. <span className="gradient-text">Get to know PromptPrinter.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-[18px] leading-[1.65] text-secondary">
              Two things live here: a guide to writing prompts yourself, and the help for everything PromptPrinter can do.
            </p>
          </div>
          <AnimatedMascot
            state="explaining"
            motion="float"
            size={170}
            className="hidden shrink-0 lg:block"
            alt="The dolphin explains the basics"
          />
        </header>
      </Rise>
      <GuidePart />
      <HelpPart />
      <Outro />
    </DocsPage>
  );
}
