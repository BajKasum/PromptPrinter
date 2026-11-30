import type { ReactNode } from "react";
import { GuideContents } from "@/features/marketing/components/guide/guide-contents";
import { GuideMobileContents } from "@/features/marketing/components/guide/guide-mobile-contents";

// Die Hülle jeder Seite der Prompting-Anleitung: am Handy der Balken "Contents" unter dem Kopf der Website, ab `lg`
// die mitlaufende Seitenleiste; rechts daneben der Text. Server-Komponente, der offene Abschnitt wird im Browser
// markiert (guide-section-links.tsx).
export function GuideShell({
  slug,
  current,
  children,
}: {
  /** Das offene Kapitel; auf der Startseite der Anleitung weggelassen. */
  slug?: string;
  /** Was der Balken am Handy neben "Contents" zeigt. */
  current: string;
  children: ReactNode;
}) {
  const contents = <GuideContents slug={slug} />;

  return (
    <div className="pt-16 lg:pt-0">
      <GuideMobileContents current={current}>{contents}</GuideMobileContents>
      <div className="container-x pb-24 pt-8 lg:flex lg:gap-14 lg:pt-32">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto pb-6 pr-2">{contents}</div>
        </aside>
        <article id="main-content" tabIndex={-1} className="min-w-0 max-w-[46rem] flex-1 focus:outline-hidden">
          {children}
        </article>
      </div>
    </div>
  );
}
