import { Pencil, MessageSquare, Copy } from "lucide-react";

// Plain data module, no "use client": a Server
// Component importing a value out of a "use client" file (how-it-works.tsx
// used to define these locally) gets a client-reference proxy for every
// export, not the real array, and `.map` throws at request time. Both
// HowItWorks (the animated rail) and the landing page's HowTo JSON-LD import
// from here, so there's still exactly one list of steps.
export const title = "From idea to finished prompt in three steps.";

// Der eine Absatz, der sagt, was PromptPrinter ist (#247): Name und Kategorie im selben Satz, in Finns Stimme. Die
// Überschriften der Startseite sprechen alle in der Ich-Form und nennen den Namen nirgends; Suchmaschinen und
// Antwortsysteme bauen die Beschreibung einer Marke aus dem Text der Seite, nicht aus <title> und Meta-Tags. Die
// Kategorie "prompt generator" steht auch in den Schlüsselwörtern des Root-Layouts.
export const intro =
  "PromptPrinter is a prompt generator that asks first. I'm Finn: you tell me what you have in mind, I ask you the questions that matter for your task, all at once, and then I write the finished prompt for ChatGPT, Claude, Gemini or any other AI.";

export const steps = [
  {
    n: "01",
    Icon: Pencil,
    title: "Tell me what you need",
    body: "Tell me in one sentence what you need an AI for, however rough. A document, a website, a database, a security review: a few notes are enough. I'll meet you wherever you are.",
  },
  {
    n: "02",
    Icon: MessageSquare,
    title: "We sort it out quickly",
    body: "I ask you a few simple questions, only about what matters for your task, and help you decide where you're not sure yet.",
    chat: true,
  },
  {
    n: "03",
    Icon: Copy,
    title: "You get your prompt, ready to go",
    body: "Fully written, right in the chat, and it works in any AI. One click copies it, and off you go.",
  },
];
