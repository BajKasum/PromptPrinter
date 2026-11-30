import Image from "next/image";
import type { GuideArt } from "@/features/marketing/lib/guide-nav";
import { cn } from "@/shared/lib/utils";

/** Kantenlänge der Bilddateien unter public/guide/ (guide-art.test.ts prüft sie). */
export const GUIDE_ART_SIZE = 560;

// Eine Finn-Szene der Anleitung. `size` ist die grösste Darstellung in px, für `sizes`; die Klasse bestimmt, wie gross
// sie auf kleinen Schirmen steht.
export function GuideScene({
  art,
  size,
  className,
  priority = false,
}: {
  art: GuideArt;
  size: number;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={art.src}
      alt={art.alt}
      width={GUIDE_ART_SIZE}
      height={GUIDE_ART_SIZE}
      sizes={`${size}px`}
      priority={priority}
      className={cn("select-none", className)}
    />
  );
}
