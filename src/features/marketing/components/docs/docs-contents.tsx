import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GuideSectionLinks, GuideSectionList } from "@/features/marketing/components/guide/guide-section-links";
import { DOCS_PARTS, DOCS_PATH, type DocsPartId, type DocsPlace } from "@/features/marketing/lib/docs-area";
import {
  GUIDE_PARTS,
  GUIDE_PATH,
  guideHref,
  guidePosition,
  type GuideChapter,
} from "@/features/marketing/lib/guide-nav";
import { DOCS_GROUPS, docHref, docStep } from "@/shared/lib/docs-nav";
import { cn } from "@/shared/lib/utils";

// The table of contents of the docs area: the overview, the prompting guide with its chapters and the help with its articles. The
// part of the open page stands unfolded, on the overview both do; within the guide each chapter has an arrow that unfolds its
// sections. Native <details> throughout, so it works without JavaScript too; a chapter's title stays a link of its own next to the
// arrow (no link inside a <summary>). The same list stands in the sidebar (from lg) and in the collapsible bar on a phone.

function ItemLink({
  href,
  number,
  current,
  className,
  children,
}: {
  href: string;
  number?: number;
  current: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "focus-glow flex items-baseline gap-2.5 rounded-md px-2 py-1.5 text-[14px] leading-snug transition-colors max-lg:py-3",
        current ? "bg-accent-subtle font-medium text-foreground" : "text-secondary hover:bg-surface hover:text-foreground",
        className
      )}
    >
      {number !== undefined && (
        <span aria-hidden className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-tertiary">
          {number}
        </span>
      )}
      <span className="min-w-0 flex-1">{children}</span>
    </Link>
  );
}

function ChapterItem({ chapter, current }: { chapter: GuideChapter; current: boolean }) {
  const href = guideHref(chapter.slug);
  return (
    <li className="relative">
      <ItemLink href={href} number={guidePosition(chapter.slug)} current={current} className="pr-9">
        {chapter.title}
      </ItemLink>
      <details open={current} className="group/chapter">
        {/* Top right in the title's row; on touch with a 44 px hit area (globals.css). */}
        <summary
          aria-label={`Sections of ${chapter.title}`}
          className="touch-hit focus-glow absolute right-0 top-0 flex h-8 w-9 cursor-pointer list-none items-center justify-center rounded-md text-tertiary transition-colors hover:bg-surface-hover hover:text-foreground marker:hidden max-lg:h-11"
        >
          <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-open/chapter:rotate-90" strokeWidth={1.8} />
        </summary>
        <div className="pl-4">
          {current ? (
            <GuideSectionLinks sections={chapter.sections} />
          ) : (
            <GuideSectionList sections={chapter.sections} chapterHref={href} />
          )}
        </div>
      </details>
    </li>
  );
}

/** A titled group of entries within a part. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <p className="mb-1.5 px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-tertiary">{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </li>
  );
}

/** One of the two parts, to unfold. */
function Part({ id, open, children }: { id: DocsPartId; open: boolean; children: ReactNode }) {
  return (
    <li className="border-t border-border pt-3">
      <details open={open} className="group/part">
        <summary className="focus-glow flex cursor-pointer list-none items-center justify-between rounded-md px-2 py-1.5 text-[15px] font-semibold text-foreground transition-colors hover:bg-surface marker:hidden max-lg:min-h-11">
          {DOCS_PARTS[id]}
          <ChevronRight
            aria-hidden
            className="h-4 w-4 shrink-0 text-tertiary transition-transform group-open/part:rotate-90"
            strokeWidth={1.8}
          />
        </summary>
        <ul className="space-y-5 pb-3 pt-2">{children}</ul>
      </details>
    </li>
  );
}

export function DocsContents({ place }: { place: DocsPlace }) {
  const { part, slug } = place;
  return (
    <nav aria-label="Docs">
      <ul className="space-y-3">
        <li>
          <ItemLink href={DOCS_PATH} current={part === null}>
            Overview
          </ItemLink>
        </li>
        <Part id="guide" open={part !== "help"}>
          <li>
            <ItemLink href={GUIDE_PATH} current={part === "guide" && !slug}>
              Start here
            </ItemLink>
          </li>
          {GUIDE_PARTS.map((group) => (
            <Group key={group.title} title={group.title}>
              {group.chapters.map((chapter) => (
                <ChapterItem key={chapter.slug} chapter={chapter} current={part === "guide" && chapter.slug === slug} />
              ))}
            </Group>
          ))}
        </Part>
        <Part id="help" open={part !== "guide"}>
          {DOCS_GROUPS.map((group) => (
            <Group key={group.title} title={group.title}>
              {group.articles.map((article) => (
                <li key={article.slug}>
                  <ItemLink
                    href={docHref(article.slug)}
                    number={docStep(article.slug)}
                    current={part === "help" && article.slug === slug}
                  >
                    {article.title}
                  </ItemLink>
                </li>
              ))}
            </Group>
          ))}
        </Part>
      </ul>
    </nav>
  );
}
