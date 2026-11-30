import Link from "next/link";
import { GuideSectionLinks } from "@/features/marketing/components/guide/guide-section-links";
import { GUIDE_PARTS, GUIDE_PATH, guideHref, type GuideChapter } from "@/features/marketing/lib/guide-nav";
import { cn } from "@/shared/lib/utils";

// Das Inhaltsverzeichnis der Anleitung: alle Teile und Kapitel, beim offenen Kapitel dazu seine Abschnitte. Dieselbe
// Liste steht in der Seitenleiste (ab lg) und im aufklappbaren Balken am Handy.

const itemClasses = "focus-glow flex items-baseline gap-2.5 rounded-md px-2 py-1.5 text-[13.5px] leading-snug";

function ChapterItem({ chapter, number, current }: { chapter: GuideChapter; number: number; current: boolean }) {
  const label = (
    <>
      <span aria-hidden className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-tertiary">
        {number}
      </span>
      <span className="min-w-0 flex-1">{chapter.title}</span>
    </>
  );

  if (chapter.draft) {
    return (
      <span className={cn(itemClasses, "text-tertiary")}>
        {label}
        <span className="rounded-full border border-border px-1.5 text-[10px] uppercase tracking-[0.06em]">Soon</span>
      </span>
    );
  }

  return (
    <>
      <Link
        href={guideHref(chapter.slug)}
        aria-current={current ? "page" : undefined}
        className={cn(
          itemClasses,
          "transition-colors",
          current ? "bg-accent-subtle font-medium text-foreground" : "text-secondary hover:bg-surface hover:text-foreground"
        )}
      >
        {label}
      </Link>
      {current && (
        <div className="ml-[17px]">
          <GuideSectionLinks sections={chapter.sections} />
        </div>
      )}
    </>
  );
}

export function GuideContents({ slug }: { slug?: string }) {
  let number = 0;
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
        {GUIDE_PARTS.map((part) => (
          <li key={part.title}>
            <p className="mb-1.5 px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-tertiary">{part.title}</p>
            <ul className="space-y-0.5">
              {part.chapters.map((chapter) => {
                number += 1;
                return (
                  <li key={chapter.slug}>
                    <ChapterItem chapter={chapter} number={number} current={chapter.slug === slug} />
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}
