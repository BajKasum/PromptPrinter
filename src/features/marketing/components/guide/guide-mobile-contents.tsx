"use client";

import { useRef, type ReactNode } from "react";
import { ChevronDown, ListTree } from "lucide-react";

// Der Balken "Contents" am Handy und Tablet: ein natives <details>, das auch ohne JavaScript aufgeht. Mit JavaScript
// schliesst es sich, sobald ein Link darin gewählt wird (sonst läge die Liste über dem angesprungenen Abschnitt),
// und mit Escape.
export function GuideMobileContents({ current, children }: { current: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    // Der Kopf der Website liegt darüber (fest, 64 px) und seine Wasserkante hängt 18 px tiefer: der Balken beginnt
    // direkt unter der Leiste und lässt dieser Kante oben Platz.
    <div className="sticky top-16 z-30 border-b border-border bg-background pt-[18px] lg:hidden">
      <details
        ref={ref}
        className="group"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            close();
            ref.current?.querySelector("summary")?.focus();
          }
        }}
      >
        <summary className="focus-glow container-x flex min-h-11 cursor-pointer list-none items-center gap-2.5 pb-1 text-[14px] [&::-webkit-details-marker]:hidden">
          <ListTree aria-hidden className="size-4 shrink-0 text-accent-text" strokeWidth={1.8} />
          <span className="font-medium text-foreground">Contents</span>
          <span className="min-w-0 flex-1 truncate text-tertiary">{current}</span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-tertiary transition-transform group-open:rotate-180"
            strokeWidth={1.8}
          />
        </summary>
        <div className="container-x relative max-h-[calc(100dvh-10rem)] overflow-y-auto border-t border-border py-4">
          {children}
        </div>
      </details>
    </div>
  );
}
