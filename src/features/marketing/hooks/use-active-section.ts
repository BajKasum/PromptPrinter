"use client";

import "client-only";

import { useEffect, useState } from "react";

/**
 * Die id des Abschnitts, dessen Überschrift zuletzt die Lesemarke passiert hat (für das Inhaltsverzeichnis); vor der
 * ersten Überschrift `null`. Am Seitenende gilt der letzte Abschnitt, auch wenn er die Marke nicht mehr erreicht.
 */
export function useActiveSection(ids: readonly string[], offset = 160): string | null {
  const [active, setActive] = useState<string | null>(null);
  // Als Zeichenkette: eine neu gebaute Liste mit denselben ids startet den Effekt nicht neu.
  const key = ids.join(" ");

  useEffect(() => {
    const sections = key.split(" ").filter(Boolean);
    let frame = 0;

    const update = () => {
      frame = 0;
      const passed = sections.filter((id) => {
        const heading = document.getElementById(id);
        return heading !== null && heading.getBoundingClientRect().top <= offset;
      });
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setActive((atEnd ? sections.at(-1) : passed.at(-1)) ?? null);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key, offset]);

  return active;
}
