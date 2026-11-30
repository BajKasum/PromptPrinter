import Link from "next/link";
import { GuideSectionLinks } from "@/features/marketing/components/guide/guide-section-links";
import { GUIDE_PARTS, GUIDE_PATH, guideHref, type GuideChapter } from "@/features/marketing/lib/guide-nav";
import { cn } from "@/shared/lib/utils";

// Das Inhaltsverzeichnis der Anleitung: alle Teile und Kapitel, beim offenen Kapitel dazu seine Abschnitte. Dieselbe
// Liste steht in der Seitenleiste (ab lg) und im aufklappbaren Balken am Handy.

function ChapterItem({ chapter, number, current }: { chapter: GuideChapter; number: number; current: boolean }) {
  return (
    <>
      <Link
        href={guideHref(chapter.slug)}
        aria-current={current ? "page" : undefined}
        className={cn(
          "focus-glow flex items-baseline gap-2.5 rounded-md px-2 py-1.5 text-[13.5px] leading-snug transition-colors",
          current ? "bg-accent-subtle font-medium text-foreground" : "text-secondary hover:bg-surface hover:text-foreground"
        )}
      >
        <span aria-hidden className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-tertiary">
          {number}
        </span>
        <span className="min-w-0 flex-1">{chapter.title}</span>
      </Link>
      {current && (
        <div className="pl-4">
          <GuideSectionLinks sections={chapter.sections} />
        </div>
      )}
    </>
  );
}

export function GuideContents({ slug }: { slug?: string }) {
  return (
    <nav aria-label="Prompting guide">
      <Link
        href={GUIDE_PATH}
        aria-current={slug ? undefined : "page"}
        className={cn(
          "focus-glow mb-5 block rounded-md px-2 py-1.5 text-[13.5px] transition-colors",
          slug ? "text-secondary hover:bg-surface hover:text-foreground" : "bg-accent-subtle font-medium text-foreground"
        )}
      >
        Start here
      </Link>
      <ul className="space-y-5">
        {GUIDE_PARTS.map((part, partIndex) => {
          const before = GUIDE_PARTS.slice(0, partIndex).reduce((sum, p) => sum + p.chapters.length, 0);
          return (
            <li key={part.title}>
              <p className="mb-1.5 px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-tertiary">{part.title}</p>
              <ul className="space-y-0.5">
                {part.chapters.map((chapter, index) => (
                  <li key={chapter.slug}>
                    <ChapterItem chapter={chapter} number={before + index + 1} current={chapter.slug === slug} />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
