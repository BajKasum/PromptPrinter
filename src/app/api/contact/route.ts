import { NextResponse } from "next/server";
import { z, responseIssues } from "@/shared/lib/zod";
import { problem, rateLimitedProblem } from "@/server/http/api-problem";
import { readBody } from "@/server/http/validated-body";
import { messagesFor } from "@/server/i18n";
import { rateLimit, rateLimitKey, clientIp } from "@/server/security/rate-limit";
import { verifyTurnstileToken, MAX_TURNSTILE_TOKEN_CHARS } from "@/server/security/turnstile";
import { mailConfigured, sendMail } from "@/server/mail/resend";
import { CONTACT_TOPIC_LABELS, contactSchema } from "@/shared/lib/contact";
import { LEGAL } from "@/shared/lib/legal";
import { logWarning } from "@/shared/lib/observability";

export const runtime = "nodejs";

/**
 * Das Kontaktformular auf /contact: eine Nachricht, per Mail an den Betreiber.
 *
 * Anonym, deshalb wie /api/auth gebaut: erst das Ratenlimit (billig, vor dem
 * Lesen des Körpers), dann Körper und Schema, dann die Mensch-Prüfung, dann der
 * Versand. Nichts wird gespeichert, die Nachricht liegt danach nur im Postfach
 * des Betreibers (und 30 Tage im Versandprotokoll von Resend).
 *
 * Zwei Grenzen, weil der Versand an den Resend-Zugang der Auth-Mails gekoppelt
 * ist (siehe server/mail/resend.ts): fünf Nachrichten pro Stunde und Adresse,
 * und zwanzig am Tag insgesamt. Ohne die zweite könnte ein Schwarm das
 * Tageslimit von Resend aufbrauchen und damit den Reset-Link echter Nutzer
 * verdrängen.
 */
const PER_IP = { limit: 5, windowMs: 60 * 60 * 1000 };
const PER_DAY = { limit: 20, windowMs: 24 * 60 * 60 * 1000 };

const requestSchema = contactSchema.extend({
  turnstileToken: z.string().max(MAX_TURNSTILE_TOKEN_CHARS).optional(),
});

export async function POST(req: Request) {
  const rl = await rateLimit(rateLimitKey(req, "contact"), PER_IP);
  if (!rl.allowed) {
    return rateLimitedProblem("You've just sent several messages. Please wait a while and try again later.", rl);
  }

  // Das Kontaktformular ist englisch, also auch seine Fehler.
  const read = await readBody(req, { tooLarge: "Your message is too large.", unreadable: messagesFor("en").api.unreadable });
  if (read instanceof Response) return read;

  const parsed = requestSchema.safeParse(read.body);
  if (!parsed.success) {
    return problem(400, "Please check your details: a valid email address and a message of at least 10 characters.", {
      issues: responseIssues(parsed.error.issues),
    });
  }
  const input = parsed.data;

  // Köderfeld gefüllt: ein Bot. Wie ein Erfolg antworten, nichts senden.
  if (input.website) return NextResponse.json({ ok: true });

  const verdict = await verifyTurnstileToken(input.turnstileToken, clientIp(req));
  if (!verdict.ok) {
    logWarning("turnstile.rejected", { action: "contact", reason: verdict.reason });
    return problem(
      403,
      "The human check failed. Please reload the page and try again.",
      { kind: "captcha" }
    );
  }

  if (!mailConfigured()) {
    return problem(503, `The form isn't available right now. Please write to me directly at ${LEGAL.email}.`);
  }

  const day = await rateLimit("contact:all", PER_DAY);
  if (!day.allowed) {
    return problem(503, `A lot of messages have already come in today. Please write to me directly at ${LEGAL.email}.`);
  }

  const topic = CONTACT_TOPIC_LABELS[input.topic];
  const sender = input.name ? `${input.name} <${input.email}>` : input.email;
  const sent = await sendMail({
    to: LEGAL.email,
    replyTo: input.email,
    subject: `Contact: ${topic}`,
    text: `New message from the contact form\n\nTopic: ${topic}\nFrom: ${sender}\n\n${input.message}\n`,
  });
  if (!sent.ok) {
    return problem(502, `Your message couldn't be sent. Please write to me directly at ${LEGAL.email}.`);
  }

  // Eine Meldung rechtswidriger Inhalte (Digital Services Act, Art. 16 Abs. 4) wird dem Absender
  // bestätigt. Nur dann: eine Bestätigung an eine Adresse, die jemand ins Formular tippt, wäre sonst
  // ein Weg, einem Dritten Mails zuzustellen. Der Text gibt die Nachricht nicht wieder. Scheitert die
  // Bestätigung, ist die Meldung trotzdem angekommen: kein Fehler für den Absender, nur ein Logeintrag.
  if (input.topic === "report") {
    const ack = await sendMail({
      to: input.email,
      subject: "Your report has been received",
      text:
        "Hello,\n\nYour report sent through the form on promptprinter.app has reached me. " +
        "I'll look into it and let you know my decision.\n\n" +
        "If you didn't send this report yourself, you can ignore this email.\n\n" +
        `${LEGAL.operator}\nPromptPrinter\n`,
    });
    if (!ack.ok) logWarning("contact.ack_failed", { reason: ack.reason });
  }

  return NextResponse.json({ ok: true });
}
