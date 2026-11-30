/**
 * Finn, the PromptPrinter dolphin mascot, as a finite state system.
 *
 * Single source of truth for "which artwork + which idle animation" each mascot
 * state uses. Swap a PNG here (or retrain the look) and it changes everywhere.
 * See MASCOT.md for the full system: where each state appears, the user emotion
 * it supports and the business goal it serves.
 *
 * Artwork lives at /public/mascot/dolphin-<state>.png (transparent square PNG).
 */

export type MascotState =
  | "idle"
  | "welcoming"
  | "curious"
  | "listening"
  | "thinking"
  | "researching"
  | "building"
  | "organizing"
  | "explaining"
  | "delivering"
  | "celebrating"
  | "helping"
  | "waiting"
  | "sad";

/** Named idle-motion presets (implemented in animated-mascot.tsx). */
export type MascotMotion =
  | "none"
  | "float" // gentle vertical bob, welcoming / idle
  | "lean" // slow inquisitive tilt, curious / explaining / researching
  | "nod" // attentive nodding, listening
  | "think" // slow drift while pondering, thinking
  | "bob" // swim-bob + sway, waiting
  | "cheer" // energetic hop + wiggle, celebrating
  | "peek" // small supportive nudge, helping
  | "sigh"; // slow downward settle, sad

export interface MascotStateDef {
  /** Artwork path under /public. */
  src: string;
  /** Meaningful label for standalone placements (decorative usage passes alt=""). */
  alt: string;
  /** Default idle animation for this state. */
  motion: MascotMotion;
}

export const MASCOT_STATES: Record<MascotState, MascotStateDef> = {
  idle: {
    src: "/mascot/dolphin.png",
    alt: "Finn, the PromptPrinter dolphin",
    motion: "float",
  },
  welcoming: {
    src: "/mascot/dolphin-welcoming.png",
    alt: "Finn waving hello",
    motion: "float",
  },
  curious: {
    src: "/mascot/dolphin-curious.png",
    alt: "Finn, curious about your idea",
    motion: "lean",
  },
  listening: {
    src: "/mascot/dolphin-listening.png",
    alt: "Finn listening closely",
    motion: "nod",
  },
  thinking: {
    src: "/mascot/dolphin-thinking.png",
    alt: "Finn thinking about your idea",
    motion: "think",
  },
  researching: {
    src: "/mascot/dolphin-researching.png",
    alt: "Finn looking things up",
    motion: "lean",
  },
  building: {
    src: "/mascot/dolphin-building.png",
    alt: "Finn building",
    motion: "float",
  },
  organizing: {
    src: "/mascot/dolphin-organizing.png",
    alt: "Finn putting everything in order",
    motion: "float",
  },
  explaining: {
    src: "/mascot/dolphin-explaining.png",
    alt: "Finn explaining the result",
    motion: "lean",
  },
  delivering: {
    src: "/mascot/dolphin-delivering.png",
    alt: "Finn handing you the finished prompt",
    motion: "float",
  },
  celebrating: {
    src: "/mascot/dolphin-celebrating.png",
    alt: "Finn celebrating with you",
    motion: "cheer",
  },
  helping: {
    src: "/mascot/dolphin-helping.png",
    alt: "Finn holding out a helping fin",
    motion: "peek",
  },
  waiting: {
    src: "/mascot/dolphin-waiting.png",
    alt: "Finn waiting patiently",
    motion: "bob",
  },
  sad: {
    src: "/mascot/dolphin-sad.png",
    alt: "Finn looking sad",
    motion: "sigh",
  },
};
