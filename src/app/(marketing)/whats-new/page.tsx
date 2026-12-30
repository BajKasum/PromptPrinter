import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WHATS_NEW_ENTRIES, WHATS_NEW_PATH } from "@/features/marketing/lib/whats-new";
import { formatLongDate } from "@/features/marketing/lib/article-schema";
import { pageMetadata } from "@/shared/lib/page-metadata";
import { FadeIn } from "@/shared/motion/fade-in";
import { Rise } from "@/shared/motion/rise";

export const metadata: Metadata = pageMetadata({
  title: "What's new",
  description:
    "What has changed in PromptPrinter, in plain English: new features and improvements for the people who use it, newest first.",
  path: WHATS_NEW_PATH,
});

// The entries stand in features/marketing/lib/whats-new.ts, so this page only renders them. No FadeIn or motion
// around the h1, like every public page.

export default function WhatsNewPage() {
  return (
    <section id="main-content" tabIndex={-1} className="container-x pt-32 md:pt-40 pb-20 focus:outline-hidden">
      <Rise>
        <p className="mb-5 text-[11px] font-mono uppercase tracking-[0.08em] text-accent-text">What&apos;s new</p>
        <h1 className="text-balance text-[40px] md:text-[58px] leading-[1.05] tracking-[-0.04em] font-semibold text-foreground">
          What has changed, <span className="gradient-text">in plain English.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[18px] leading-[1.65] text-secondary">
          The changes you would notice when you use PromptPrinter, newest first. No internals, just what is new for you.
        </p>
      </Rise>

      <div className="mt-14 max-w-3xl">
        {WHATS_NEW_ENTRIES.map((entry) => (
          <FadeIn key={`${entry.date}-${entry.title}`} className="border-t border-border py-8 first:border-t-0 first:pt-0">
            <article>
              <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-tertiary">
                <time dateTime={entry.date}>{formatLongDate(entry.date)}</time>
              </p>
              <h2 className="mt-2 text-[24px] font-semibold tracking-[-0.015em] text-foreground">{entry.title}</h2>
              <p className="mt-2 text-[15.5px] leading-[1.65] text-secondary">{entry.body}</p>
              {entry.link ? (
                <Link
                  href={entry.link.href}
                  className="focus-glow mt-3 inline-flex items-center gap-1.5 rounded-sm py-1 text-[15px] font-medium text-accent-text"
                >
                  {entry.link.label}
                  <ArrowRight aria-hidden className="h-4 w-4" strokeWidth={1.8} />
                </Link>
              ) : null}
            </article>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}
