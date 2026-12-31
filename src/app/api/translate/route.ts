import { NextResponse } from "next/server";
import { problem } from "@/server/http/api-problem";
import { readBody } from "@/server/http/validated-body";
import { createClient } from "@/server/supabase/server";
import { rateLimit, rateLimitKey } from "@/server/security/rate-limit";
import { denied } from "@/server/security/security-log";
import { reserveModelCall } from "@/server/model-call";
import { chatCompleteStream, classifyLlmFailure, llmConfig, LlmEmptyReplyError } from "@/server/llm";
import { requestT } from "@/server/i18n";
import { textlessError } from "@/server/textless-error";
import { deliveredPromptHash } from "@/server/free-trial";
import {
  hasTranslatableText,
  markPrompt,
  restorePrompt,
  translationMessage,
  translationSystem,
} from "@/server/prompt-translation";
import { describeLlmFailure } from "@/features/chat/lib/turn-failures";
import { LOCALE_ENGLISH_NAMES } from "@/shared/i18n/locales";
import { captureError, logEvent, logWarning } from "@/shared/lib/observability";
import {
  TRANSLATE_MAX_BODY_BYTES,
  TRANSLATE_MAX_OUTPUT_TOKENS,
  TRANSLATE_MAX_OUTPUT_TOKENS_BYOK,
  translateRequestSchema,
} from "@/shared/lib/translate-prompt";
import { secondFactorRefusal } from "@/server/supabase/second-factor-refusal";
import type { Messages } from "@/shared/i18n/messages/de";

export const runtime = "nodejs";
// Like the chat and the trial run: longer than the turn's overall deadline (server/llm/http.ts), so the catch branch below runs.
export const maxDuration = 300;

/** The browser's session with the second factor, otherwise the rejection. */
async function openSession(m: Messages["api"]) {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return problem(503, m.translateUnavailable);
  }
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return denied("translate", problem(401, m.signInRequired));
  return (await secondFactorRefusal("translate", supabase, user, m.secondFactorRequired)) ?? { supabase, user };
}

/** Prompt and language, or the rejection. */
async function readRequest(req: Request, m: Messages["api"]) {
  const texts = { tooLarge: m.translateTooLong, unreadable: m.unreadableReload };
  const read = await readBody(req, texts, TRANSLATE_MAX_BODY_BYTES);
  if (read instanceof Response) return read;
  const parsed = translateRequestSchema.safeParse(read.body);
  if (parsed.success) return parsed.data;
  const tooLong = parsed.error.issues.some((issue) => issue.code === "too_big");
  return problem(400, tooLong ? m.translateTooLong : m.unreadableReload);
}

/** The model's whole answer. `onText` hears that something came, for the caller's handling of an abort. */
async function askModel(opts: Omit<Parameters<typeof chatCompleteStream>[0], "maxOutputTokens" | "onTruncated">, onText: () => void) {
  let reply = "";
  let truncated = false;
  const maxOutputTokens = opts.override ? TRANSLATE_MAX_OUTPUT_TOKENS_BYOK : TRANSLATE_MAX_OUTPUT_TOKENS;
  for await (const chunk of chatCompleteStream({ ...opts, maxOutputTokens, onTruncated: () => (truncated = true) })) {
    reply += chunk;
    if (reply.trim()) onText();
  }
  if (!reply.trim()) throw new LlmEmptyReplyError(opts.override?.provider ?? llmConfig()?.provider ?? "provider");
  return { reply, truncated };
}

/**
 * Translates a finished prompt and returns only the translated text; nothing is stored. Code, addresses, names and placeholders never
 * reach the model as text (server/prompt-translation.ts). The same cost chain as the chat (server/model-call.ts); in the free
 * allowance only a prompt Finn delivered, without counting as a free prompt. Only with a session in the browser (cookie), no bearer.
 */
export async function POST(req: Request): Promise<Response> {
  // For the turn's overall deadline (server/llm/http.ts, turnDeadline).
  const requestStartedAt = Date.now();
  const m = requestT(req).t.api;
  const session = await openSession(m);
  if (session instanceof Response) return session;
  const { supabase, user } = session;

  const wanted = await readRequest(req, m);
  if (wanted instanceof Response) return wanted;
  const { prompt, language } = wanted;
  const source = markPrompt(prompt);
  // Nothing but code and placeholders: the translation is the prompt itself, without a call.
  if (!hasTranslatableText(source)) return translated(prompt);

  const allowance = await reserveModelCall({
    supabase,
    userId: user.id,
    appMetadata: user.app_metadata,
    m,
    checkHourlyLimit: () => rateLimit(rateLimitKey(req, "translate", user.id), { limit: 30, windowMs: 60 * 60 * 1000 }),
    texts: {
      tooMany: m.tooManyRequests,
      budget: m.chatBudget,
      notConfigured: m.translateUnavailable,
      unavailable: m.translateUnavailable,
    },
    // The placeholder answer of the stub is no translation.
    stubOutsideProduction: false,
    freeTrial: {
      req,
      budget: m.freeTrialBudget,
      translationOf: {
        promptHash: deliveredPromptHash(prompt),
        accountUsed: m.translationsUsed,
        notDelivered: m.translationNotDelivered,
      },
    },
  });
  if (allowance instanceof Response) return allowance;
  const { override, releaseReservations } = allowance;

  const startedAt = Date.now();
  let answer: Awaited<ReturnType<typeof askModel>>;
  let textCame = false;
  try {
    answer = await askModel(
      {
        system: translationSystem(LOCALE_ENGLISH_NAMES[language]),
        messages: [{ role: "user", content: translationMessage(source) }],
        override: override ?? undefined,
        signal: req.signal,
        requestStartedAt,
      },
      () => (textCame = true)
    );
  } catch (err) {
    // As in the trial run: once text came, the tokens are paid and the reservations stay.
    if (req.signal.aborted) {
      if (!textCame) await releaseReservations();
      return new Response(null, { status: 499 });
    }
    await releaseReservations();
    captureError("translate.failed", textlessError(err), { userId: user.id, byok: Boolean(override) });
    return problem(502, describeLlmFailure(classifyLlmFailure(err), m));
  }

  // Half a translation or one with a lost placeholder looks complete, so it is not shown at all. The tokens are paid, so the
  // reservations stay: otherwise a prompt that always fails here would be a call past every limit.
  const { reply, truncated } = answer;
  const translation = truncated ? null : restorePrompt(reply, source, prompt);
  const outcome = {
    userId: user.id,
    byok: Boolean(override),
    freeTrial: Boolean(allowance.freeTrial),
    language,
    promptChars: prompt.length,
    replyChars: reply.length,
    latencyMs: Date.now() - startedAt,
  };
  if (translation === null) {
    logWarning("translate.unusable", { ...outcome, truncated });
    return problem(502, truncated ? m.translateTruncated : m.translateUnfaithful);
  }
  logEvent("translate", outcome);
  return translated(translation);
}

const translated = (translation: string) =>
  NextResponse.json(
    { translation },
    // AI-generated (shared/lib/ai-marker.ts), like the chat's stream.
    { headers: { "cache-control": "no-store", "x-ai-generated": "true" } }
  );
