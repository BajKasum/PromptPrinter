import * as z from "@/shared/lib/zod";
import type { Locale } from "@/shared/i18n/locales";

// Translating a finished prompt (api/translate): the answer is the translated text and nothing else. The original stays as it is.

/** The languages on offer, English first. They name themselves in the list (LOCALE_NAMES). */
export const TRANSLATE_LANGUAGES = ["en", "de", "fr", "it", "es"] as const satisfies readonly Locale[];

export type TranslateLanguage = (typeof TRANSLATE_LANGUAGES)[number];

/** This long a prompt for a translation may be, in characters. */
export const TRANSLATE_MAX_PROMPT_CHARS = 20_000;

/** The request's body: the prompt as UTF-8, with room for JSON. */
export const TRANSLATE_MAX_BODY_BYTES = TRANSLATE_MAX_PROMPT_CHARS * 4 + 1024;

/** A translation is about as long as its source, so this covers the longest prompt allowed above. */
export const TRANSLATE_MAX_OUTPUT_TOKENS = 8000;

/** With an own key: thinking models count thinking as output. */
export const TRANSLATE_MAX_OUTPUT_TOKENS_BYOK = 16_000;

export const translateRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(TRANSLATE_MAX_PROMPT_CHARS),
  language: z.enum(TRANSLATE_LANGUAGES),
});
