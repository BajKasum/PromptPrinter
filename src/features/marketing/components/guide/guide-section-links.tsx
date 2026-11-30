"use client";

import { useActiveSection } from "@/features/marketing/hooks/use-active-section";
import type { GuideSection } from "@/features/marketing/lib/guide-nav";
import { cn } from "@/shared/lib/utils";

// Die Abschnitte des offenen Kapitels in der Seitenleiste. Ohne JavaScript sind es gewöhnliche Sprunglinks, mit
// JavaScript ist der gerade gelesene Abschnitt markiert.
export function GuideSectionLinks({ sections }: { sections: GuideSection[] }) {
  const active = useActiveSection(sections.map((section) => section.id));

  return (
    <ul className="mb-1.5 mt-1 space-y-0.5 border-l border-border">
      {sections.map((section) => {
        const current = section.id === active;
        return (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              aria-current={current ? "location" : undefined}
              className={cn(
                "focus-glow -ml-px block rounded-r-sm border-l-2 py-1.5 pl-3 text-[13px] leading-snug transition-colors",
                current
                  ? "border-accent font-medium text-foreground"
                  : "border-transparent text-tertiary hover:border-border-strong hover:text-foreground"
              )}
            >
              {section.title}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
