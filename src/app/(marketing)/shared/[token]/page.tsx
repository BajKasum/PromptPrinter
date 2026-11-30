import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { AnimatedMascot } from "@/shared/brand/animated-mascot";
import { Button } from "@/shared/ui/button";
import { SharedPromptCopy } from "@/features/prompts/components/shared-prompt-copy";
import { PlaceholderForm } from "@/shared/ui/placeholder-form";
import { loadSharedPrompt } from "@/server/prompt-share";
import { checkPrompt } from "@/shared/lib/prompt-check";
import { I18nProvider } from "@/shared/i18n/provider";
import { messagesFor } from "@/server/i18n";

// Die Seite ist englisch wie die ganze Website, auch dort, wo sie Texte aus dem Wörterbuch der App zeigt.
const en = messagesFor("en");

// Ein geteilter Prompt kommt von jemand anderem: was ein Agent ausführen oder befolgen würde (Befehle, Dateizugriffe,
// Versuche, frühere Regeln aufzuheben), steht als Hinweis über dem Kopieren, wie im Chat. Schlüssel und persönliche
// Angaben prüft schon der Dialog vor dem Teilen.
const SHARED_RISKS = new Set(["command", "override", "file"]);
import { rateLimit, rateLimitKey } from "@/server/security/rate-limit";

// Ein geteilter Prompt (Migration 0057, server/prompt-share.ts). Öffentlich, aber nie im Index: jede geteilte
// Adresse ist ein privater Link, den jemand weitergegeben hat. Die Seite zeigt Titel und Text, nichts über die Person
// dahinter, und lädt zum eigenen Prompt mit Finn ein. Ein unbekanntes, widerrufenes oder gelöschtes Token ist 404.
// Ratenlimit je Adresse, damit niemand Tokens durchprobiert; die Tokens selbst sind ohnehin nicht erratbar.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "A shared prompt",
  description: "A prompt someone made with PromptPrinter and shared with you.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function SharedPromptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  // rateLimitKey liest die Adresse aus den Kopfzeilen einer Anfrage; eine Seite hat keine, also eine aus ihren Kopfzeilen.
  const visit = new Request("https://promptprinter.local/shared", { headers: await headers() });
  const rl = await rateLimit(rateLimitKey(visit, "share-view"), { limit: 60, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return (
      <section id="main-content" tabIndex={-1} className="container-x pt-32 pb-24 text-center focus:outline-hidden md:pt-40">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-foreground">Take a breather.</h1>
        <p className="mt-3 text-secondary">A lot of requests just came from here. Try again in a few minutes.</p>
      </section>
    );
  }

  const prompt = await loadSharedPrompt(token);
  if (!prompt) notFound();
  const risks = checkPrompt(prompt.content).filter((r) => SHARED_RISKS.has(r.kind));

  return (
    <>
      <section id="main-content" tabIndex={-1} className="container-x pt-32 pb-12 focus:outline-hidden md:pt-40">
        <div className="mx-auto max-w-3xl">
          <p className="text-[14px] text-secondary">Someone shared this prompt with you.</p>
          <h1 className="mt-2 text-balance text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground md:text-[40px]">
            {prompt.title || "A shared prompt"}
          </h1>
          <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-surface-raised">
            <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap px-5 py-4 font-mono text-[13.5px] leading-[1.7] text-foreground">
              {prompt.content}
            </pre>
            {risks.length > 0 && (
              <div role="note" className="border-t border-border bg-warning/10 px-5 py-3 text-[13px] text-foreground">
                {en.chat.promptCheck.intro}{" "}
                {risks.map((r) => `${en.chat.promptCheck[r.kind]} (${r.samples.join(", ")})`).join("; ")}
              </div>
            )}
            {/* Das Formular nimmt seine Texte aus dem Wörterbuch der App: der Provider reicht das englische herein, wie das
                (app)-Layout das der gewählten Sprache. Die Eingaben bleiben im Browser. */}
            <I18nProvider locale="en" messages={en}>
              <PlaceholderForm
                prompt={prompt.content}
                hint="What you enter stays in this browser and goes to no one."
                className="md:px-5"
              />
            </I18nProvider>
            <div className="flex items-center justify-end border-t border-border px-3 py-2">
              <SharedPromptCopy content={prompt.content} />
            </div>
          </div>
          <p className="mt-3 text-[13px] text-tertiary">
            Copy it into the AI of your choice. Check first that everything in it fits your task.
          </p>
        </div>
      </section>

      <section className="container-x pb-24 md:pb-32">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-2xl border border-accent/60 bg-accent/30 px-6 py-10 text-center">
          <AnimatedMascot state="welcoming" motion="bob" size={96} alt="" />
          <h2 className="text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground md:text-[30px]">
            Make your own prompt with Finn.
          </h2>
          <p className="max-w-xl text-[15.5px] leading-[1.7] text-secondary">
            You tell me what you have in mind. I ask once, briefly, what matters for the task, and then you get a
            prompt like this one, for any AI.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="primary">
              <Link href="/signup">Start with Finn</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/#features">How it works</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
