import type { CSSProperties } from "react";
import { Figure } from "@/features/marketing/components/guide/guide-blocks";
import { Mascot } from "@/shared/brand/mascot";
import { cn } from "@/shared/lib/utils";

// Die Meta-Prompting-Pyramide: von unten nach oben gelesen, in der Liste wie am Bild (flex-col-reverse). Die Stufen
// sind HTML, damit die Beschriftung scharf bleibt, in beiden Farbschemen lesbar und für Screenreader eine Liste.
// Unter `sm` stehen sie als Stapel gleich breiter Blöcke, sonst würde die Schrift in der Spitze zu eng.

// width: Breite der Stufe, inset: wie weit die Oberkante je Seite eingerückt ist (in % der Stufe). Zusammen ergeben
// die Werte eine durchgehende Schräge.
const LEVELS = [
  { name: "Goal", text: "What a good result does", width: 100, inset: 8, tone: "bg-accent/10" },
  { name: "Draft", text: "Your own first prompt", width: 82, inset: 9.8, tone: "bg-accent/20" },
  { name: "Meta-prompt", text: "A model critiques it", width: 64, inset: 12.5, tone: "bg-accent/35" },
  { name: "Test", text: "Real inputs decide", width: 46, inset: 17.4, tone: "bg-accent text-accent-foreground" },
];

export function MetaPyramid() {
  return (
    <Figure caption="Read it from the bottom. Each level rests on the one below it.">
      <div className="mx-auto max-w-[40rem]">
        <div className="-mb-1.5 flex justify-center">
          <Mascot state="building" size={128} className="size-28 sm:size-32" alt="Finn the dolphin in a hard hat on top of the pyramid" />
        </div>
        <ol className="m-0 flex list-none flex-col-reverse items-center gap-1.5 p-0">
          {LEVELS.map((level, index) => (
            <li
              key={level.name}
              style={{ "--w": `${level.width}%`, "--i": `${level.inset}%` } as CSSProperties}
              className={cn(
                "m-0 flex min-h-[74px] w-full flex-col items-center justify-center rounded-lg px-4 py-3 text-center",
                "sm:w-(--w) sm:rounded-none sm:[clip-path:polygon(var(--i)_0,calc(100%_-_var(--i))_0,100%_100%,0_100%)]",
                level.tone,
                index < LEVELS.length - 1 && "text-foreground"
              )}
            >
              <span className="text-[15px] font-semibold leading-tight">
                <span className="mr-1.5 font-mono text-[11px] font-normal">{index + 1}</span>
                {level.name}
              </span>
              <span className="mt-0.5 text-[13px] leading-snug">{level.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </Figure>
  );
}
