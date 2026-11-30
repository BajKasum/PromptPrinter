import * as z from "@/shared/lib/zod";

/**
 * Das Kontaktformular auf /contact: Themen, Grenzen und das Schema, das der
 * Browser vor dem Senden und die Route (`/api/contact`) beim Empfangen prüft.
 * Eine Quelle, damit beide dieselben Grenzen meinen.
 *
 * Die ersten vier Themen sind die Kacheln der Seite, in derselben Reihenfolge.
 * "report" ist der Meldeweg für rechtswidrige Inhalte (Digital Services Act,
 * Art. 16): er hat keine Kachel, nur den Eintrag im Formular, und die Route
 * bestätigt den Eingang per Mail an den Absender (Art. 16 Abs. 4).
 */
export const CONTACT_TOPICS = ["bug", "question", "idea", "data", "report"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_LABELS: Record<ContactTopic, string> = {
  bug: "Something is broken",
  question: "I'm stuck",
  idea: "Something's missing",
  data: "Data and legal",
  report: "Report illegal content",
};

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  messageMin: 10,
  messageMax: 4000,
} as const;

export const contactSchema = z.object({
  name: z.string().trim().max(CONTACT_LIMITS.name).optional(),
  email: z.string().trim().email().max(CONTACT_LIMITS.email),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(CONTACT_LIMITS.messageMin).max(CONTACT_LIMITS.messageMax),
  // Köder für Bots: ein Feld, das Menschen nicht sehen und deshalb leer lassen.
  // Gefüllt heißt automatisiert; die Route antwortet dann wie bei Erfolg und
  // sendet nichts, damit der Bot nicht lernt, woran er gescheitert ist.
  website: z.string().max(200).optional(),
});
