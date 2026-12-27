import type { ReactNode } from "react";
import { FadeIn } from "@/shared/motion/fade-in";
import { AnimatedMascot } from "@/shared/brand/animated-mascot";
import type { MascotMotion, MascotState } from "@/shared/brand/mascot-states";

/** The end of /skill, /terminal and /mcp: Finn, one line and the buttons that lead on, passed as children. */
export function ClosingInvite({
  mascot,
  motion,
  title,
  children,
}: {
  mascot: MascotState;
  motion: MascotMotion;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="container-x pb-24 md:pb-32">
      <FadeIn>
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
          <AnimatedMascot state={mascot} motion={motion} size={96} alt="" />
          <h2 className="text-balance text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground md:text-[32px]">
            {title}
          </h2>
          <div className="flex flex-wrap justify-center gap-3">{children}</div>
        </div>
      </FadeIn>
    </section>
  );
}
