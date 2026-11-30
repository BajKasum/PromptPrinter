"use client";

import { useState, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { GuideContents } from "@/features/marketing/components/guide/guide-contents";
import { GuideMobileContents } from "@/features/marketing/components/guide/guide-mobile-contents";
import { GuideSidebar } from "@/features/marketing/components/guide/guide-sidebar";
import { guideChapterBySlug } from "@/features/marketing/lib/guide-nav";
import { cn } from "@/shared/lib/utils";

// Die Hülle der Prompting-Anleitung, vom Layout gerendert: am Handy der Balken "Contents" unter dem Kopf der Website,
// ab `lg` die Seitenleiste am linken Fensterrand, rechts daneben die Seite (GuideArticle). Das offene Kapitel liest
// sie aus der Adresse. Weil das Layout beim Wechsel zwischen den Kapiteln stehen bleibt, behält die Leiste ihren
// Scrollstand und bleibt zugeklappt, ohne dass etwas gespeichert wird.
export function GuideShell({ children }: { children: ReactNode }) {
  const slug = useSelectedLayoutSegment() ?? undefined;
  const [open, setOpen] = useState(true);
  const current = (slug && guideChapterBySlug(slug)?.title) || "Start here";

  return (
    <div className="pt-16 lg:pt-0">
      {/* Neues Element je Kapitel: der Balken ist dann wieder zu, auch nach "Zurück" im Browser. */}
      <GuideMobileContents key={slug ?? "start"} current={current}>
        <GuideContents slug={slug} />
      </GuideMobileContents>
      <div className="lg:flex">
        <GuideSidebar slug={slug} open={open} onToggle={() => setOpen((value) => !value)} />
        {/* Ab 1536 px bleibt rechts fast so viel Platz frei, wie die Leiste links belegt: der Text steht dann mittig im Fenster. */}
        <div className={cn("min-w-0 flex-1", open ? "2xl:pr-72" : "2xl:pr-14")}>{children}</div>
      </div>
    </div>
  );
}
