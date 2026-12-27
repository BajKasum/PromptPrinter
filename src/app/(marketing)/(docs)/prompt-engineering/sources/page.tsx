import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FinnNote, Section } from "@/features/marketing/components/guide/guide-blocks";
import { GuideChapterPage } from "@/features/marketing/components/guide/guide-chapter";
import { guideMetadata } from "@/features/marketing/lib/article-metadata";
import { formatLongDate } from "@/features/marketing/lib/article-schema";
import { chaptersCiting, guideChapter, guideHref, GUIDE_SOURCES_SLUG } from "@/features/marketing/lib/guide-nav";
import { GUIDE_SOURCES, GUIDE_SOURCES_CHECKED, type GuideSourceId } from "@/features/marketing/lib/guide-sources";

const chapter = guideChapter(GUIDE_SOURCES_SLUG);

export const metadata: Metadata = guideMetadata(chapter);

/** One source: its page, what it is about and the chapters that rest on it. */
function SourceEntry({ id }: { id: GuideSourceId }) {
  const source = GUIDE_SOURCES[id];
  return (
    <li className="card-surface p-5">
      <a
        href={source.url}
        rel="noopener"
        className="focus-glow inline-flex items-start gap-1.5 rounded-sm text-[16px] font-semibold leading-snug"
      >
        {source.title}
        <ArrowUpRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
      </a>
      <p className="mt-1.5 mb-3 text-[15px] leading-[1.6]">{source.covers}</p>
      <p className="mb-0 text-[13.5px] leading-[1.7] text-tertiary">
        Used in{" "}
        {chaptersCiting(id).map((citing, index) => (
          <span key={citing.slug}>
            {index > 0 && ", "}
            <Link href={guideHref(citing.slug)}>{citing.title}</Link>
          </span>
        ))}
      </p>
    </li>
  );
}

/** All sources of one provider, in the order of guide-sources.ts. */
function SourceList({ publisher }: { publisher: string }) {
  const ids = (Object.keys(GUIDE_SOURCES) as GuideSourceId[]).filter((id) => GUIDE_SOURCES[id].publisher === publisher);
  return (
    <ul className="my-5 list-none space-y-3 pl-0">
      {ids.map((id) => (
        <SourceEntry key={id} id={id} />
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <GuideChapterPage
      chapter={chapter}
      intro="The techniques in this guide aren't my invention. They come from the companies that build the models, and here is every page I used."
    >
      <Section chapter={chapter} id="how">
        <p>
          Every claim about how models behave links to a provider&apos;s own guide, right where it stands in the text.
          Blogs and summaries by others don&apos;t count. Where the providers disagree, the chapter says so.
        </p>
        <p>
          All pages were last opened on{" "}
          <time dateTime={GUIDE_SOURCES_CHECKED}>{formatLongDate(GUIDE_SOURCES_CHECKED)}</time>. They change as models
          change, so if a detail matters, read the original.
        </p>
      </Section>
      <Section chapter={chapter} id="anthropic">
        <SourceList publisher="Anthropic" />
      </Section>
      <Section chapter={chapter} id="openai">
        <SourceList publisher="OpenAI" />
      </Section>
      <Section chapter={chapter} id="google">
        <SourceList publisher="Google" />
      </Section>
      <Section chapter={chapter} id="own-work">
        <p>
          The example prompts, templates, exercises and pictures don&apos;t come from the providers. They were made for
          this guide to put the techniques into practice.
        </p>
        <FinnNote state="helping" title="Found a dead link or a mistake?">
          <p>
            <Link href="/contact">Tell me</Link>, and it gets fixed.
          </p>
        </FinnNote>
      </Section>
    </GuideChapterPage>
  );
}
