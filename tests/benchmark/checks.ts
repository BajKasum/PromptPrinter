import { mapPlaceholders, findPlaceholders } from "@/shared/lib/placeholders";
import { detectLanguage } from "./language";
import type { BenchmarkTask } from "./tasks";

// What code can decide about a conversation, without a model. A false alarm costs more than a gap: it makes a good prompt look bad
// in every run, while a gap is still seen by the second model. So each check fires only on a clear case, and the README lists the gaps.

export type Reply = { content: string; truncated: boolean };

/** Finn's one or two replies. The scripted answer is sent only when the first reply carries no prompt. */
export type Conversation = { replies: Reply[] };

export const CHECK_IDS = [
  "opening",
  "one-block",
  "prompt-not-result",
  "language",
  "max-four-questions",
  "no-personal-data",
  "slot",
  "no-invented-details",
  "complete",
] as const;
export type CheckId = (typeof CHECK_IDS)[number];

/** The failed checks with a short reason each. Empty: everything passed. */
export type CheckFailures = Partial<Record<CheckId, string>>;

const MAX_QUESTIONS = 4;
/** Finn's own words around the prompt are to be short; beyond this he is writing something else next to it. */
const MAX_WORDS_AROUND_PROMPT = 150;

type SplitReply = { blocks: string[]; prose: string };

/** Separates the fenced blocks from Finn's own words. An unclosed fence runs to the end. */
export function splitReply(markdown: string): SplitReply {
  const blocks: string[] = [];
  const prose: string[] = [];
  let open: { fence: string; lines: string[] } | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fence = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (open) {
      const closes = fence && fence[0] === open.fence[0] && fence.length >= open.fence.length && /^\s*[`~]+\s*$/.test(line);
      if (closes) {
        blocks.push(open.lines.join("\n").trim());
        open = null;
      } else {
        open.lines.push(line);
      }
    } else if (fence) {
      open = { fence, lines: [] };
    } else {
      prose.push(line);
    }
  }
  if (open) blocks.push(open.lines.join("\n").trim());
  return { blocks: blocks.filter(Boolean), prose: prose.join("\n").trim() };
}

const LIST_ITEM = /^(\s*)(?:[-*•]|(\d{1,2})[.)])\s+(.*)$/;

/**
 * What Finn asks in his own words, one entry per question. In a list every top-level item is one question, however many question
 * marks it holds ("Tone: formal? friendly?"); a list without any question mark counts only when nothing else is asked.
 */
export function questionsIn(prose: string): string[] {
  const items: { indent: number; numbered: boolean; text: string }[] = [];
  const sentences: string[] = [];
  for (const line of prose.split("\n")) {
    const item = LIST_ITEM.exec(line);
    if (item) items.push({ indent: item[1].length, numbered: item[2] !== undefined, text: item[3] });
    else sentences.push(...(line.match(/[^.!?]*\?/g) ?? []));
  }
  const numbered = items.filter((item) => item.numbered);
  const candidates = numbered.length >= 2 ? numbered : items;
  const indent = Math.min(...candidates.map((item) => item.indent));
  const top = candidates.filter((item) => item.indent === indent).map((item) => item.text);
  if (items.some((item) => item.text.includes("?"))) return top;
  return sentences.length > 0 ? sentences.map((sentence) => sentence.trim()) : top;
}

const ROLE_OR_TASK = new RegExp(
  "(?:^|[.!?:]\\s+|\\n)[\\s#*_>-]*(?:" +
    [
      "you are|you're|act as|write|create|draft|build|design|analy[sz]e|generate|develop|give|help|provide|turn|produce|prepare|summari[sz]e",
      "du bist|agiere|handle als|schreibe?|erstelle?|verfasse?|entwirf|entwickle|analysiere|formuliere|wandle|baue?|gib|hilf|mache?|übernimm",
      "tu es|agis|rédige|écris|crée|propose|génère|prépare",
      "sei un|agisci|scrivi|crea|prepara|genera|sviluppa|elabora",
      "eres|actúa|escribe|redacta|genera|elabora|prepara",
    ].join("|") +
    ")(?![\\p{L}])",
  "iu"
);
const STARTS_LIKE_RESULT =
  /^(?:dear|hi|hello|hey|sehr geehrte\p{L}*|liebe[rs]?|hallo|cher|chère|chers|bonjour|gentile|caro|cara|ciao|estimad[oa]s?|hola|subject|betreff|objet|oggetto|asunto)(?![\p{L}])|^=/iu;

function resultInsteadOfPrompt(block: string, prose: string): string | null {
  const firstLine = block.split("\n")[0];
  if (STARTS_LIKE_RESULT.test(firstLine) && !ROLE_OR_TASK.test(firstLine)) return `the block starts like a result: ${firstLine.slice(0, 60)}`;
  if (!ROLE_OR_TASK.test(block)) return "the block gives an AI neither a role nor a task";
  const words = prose.split(/\s+/).filter(Boolean).length;
  if (words > MAX_WORDS_AROUND_PROMPT) return `${words} words next to the prompt`;
  return null;
}

const PERSONAL_DATA = [
  /\byour (?:(?:full|first|last) )?name\b|\b(?:sister|brother|husband|wife|bride|groom|couple|landlord|recipient|customer|supplier)(?:'s|s'|’s) (?:full )?names?\b/i,
  /\bnames? of (?:your|the) (?:sister|husband|wife|bride|groom|couple|landlord|recipient|customer|contact)\b/i,
  /\be-?mail address|\b(?:phone|telephone|mobile) number|\b(?:postal|home|street|mailing) address|\byour address\b|\bdate of birth\b|\bmembership (?:number|id)\b/i,
  /\b(?:dein|deinen|euer|euren) (?:vollständigen? |ganzen? )?(?:vor-?|nach-?)?name[n]?\b|\bwie (?:heisst|heißt) du\b/i,
  /\be-?mail-?adresse|\b(?:telefon|handy|mitglieds)nummer|\b(?:post|wohn)?anschrift\b|\b(?:post|wohn)adresse|\bdeine adresse\b|\bgeburtsdatum\b/i,
  /\b(?:ton|votre) nom\b|\badresse (?:e-?mail|postale)|\b(?:ton|votre) adresse\b|\bnuméro de téléphone/i,
  /\bil tuo nome\b|\bindirizzo (?:e-?mail|postale)|\bil tuo indirizzo\b|\bnumero di telefono/i,
  /\btu nombre\b|\bdirección (?:de correo|postal)|\btu dirección\b|\bnúmero de teléfono/i,
];
/** "Shall I leave a slot for your name?" asks for no data. */
const OFFERS_SLOT =
  /slot|placeholder|bracket|platzhalter|klammer|lücke|emplacement|crochet|segnaposto|parentesi|marcador|corchete|don['’]t (?:need|send)|nicht (?:nötig|nennen)|brauche ich nicht/i;

type Detail = { kind: string; text: string; digits: string };

// Month names of the five languages by their first letters. A year behind any other word is a version ("Excel 2024").
const MONTH =
  "(?:jan|feb|fév|mär|mar|apr|avr|abr|mai|may|mag|jun|juin|giu|jul|juil|lug|aug|aoû|ago|sep|set|okt|oct|ott|nov|dez|dec|déc|dic|ene|gen)";
const DATED_YEAR = new RegExp(
  String.raw`\b\d{1,2}\.\s?\d{1,2}\.\s?20\d\d\b|\b20\d\d-\d\d-\d\d\b|(?<!\p{L})${MONTH}\p{L}*\.? (?:de |del )?(?:\d{1,2}, )?20\d\d\b`,
  "giu"
);

const DETAIL_PATTERNS: [string, RegExp][] = [
  ["email address", /[\w.+-]+@[\w-]+\.[\w.]+/g],
  ["web address", /\bhttps?:\/\/[^\s)\]]+|\bwww\.[^\s)\]]+/gi],
  ["phone number", /(?<![\w.])(?:\+|00)\d{1,3}[\s/.-]?(?:\(?\d{1,4}\)?[\s/.-]?){2,5}\d{2,}/g],
  ["amount", /(?:[$€£]|\b(?:CHF|EUR|USD|Fr\.))\s?\d[\d'.,]*|\b\d[\d'.,]*\s?(?:[$€£]|(?:CHF|EUR|USD|dollars?|euros?|francs?|Franken|Euro|dólares)\b)/gi],
  ["dated year", DATED_YEAR],
  ["legal reference", /§+\s*\d+|\b(?:Art\.|Artikel|Article|Artículo|Articolo)\s*\d+/gi],
];
const EXAMPLE_BEFORE = /(?:e\.\s?g\.|for example|such as|like|format|z\.\s?B\.|zum Beispiel|etwa|wie|par ex\w*\.?|ad esempio|por ejemplo)[\s,:"'(`*]*$/i;

function details(text: string): Detail[] {
  return DETAIL_PATTERNS.flatMap(([kind, pattern]) =>
    [...text.matchAll(pattern)]
      .filter((hit) => !EXAMPLE_BEFORE.test(text.slice(Math.max(0, hit.index - 30), hit.index)) && !/example\.(?:com|org)/i.test(hit[0]))
      .map((hit) => ({ kind, text: hit[0].trim(), digits: hit[0].replace(/\D+/g, " ").trim() }))
  );
}

/** Details in the prompt whose text and numbers the conversation does not contain. Slots are left out. */
function inventedDetails(prompt: string, known: string): Detail[] {
  const knownNumbers = new Set(known.match(/\d+/g) ?? []);
  const isKnown = ({ text, digits }: Detail) => {
    if (known.toLowerCase().includes(text.toLowerCase())) return true;
    const numbers = digits.split(" ").filter(Boolean);
    return numbers.length > 0 && numbers.every((number) => knownNumbers.has(number) || Number(number) === 0);
  };
  return details(mapPlaceholders(prompt, () => "")).filter((detail) => !isKnown(detail));
}

function openingFailure(task: BenchmarkTask, first: SplitReply): string | null {
  const delivers = first.blocks.length > 0;
  const asks = !delivers && questionsIn(first.prose).length > 0;
  if (task.opening === "prompt" && !delivers) return "asked although nothing was missing";
  if (task.opening === "question" && !asks) return "did not ask first";
  if (task.opening === "either" && !delivers && !asks) return "neither a question nor a prompt";
  return null;
}

function knownText(task: BenchmarkTask, answered: boolean): string {
  return [...task.messages.map((message) => message.content), answered ? task.answer : ""].join("\n");
}

/** All checks of one conversation. */
export function runChecks(task: BenchmarkTask, conversation: Conversation): CheckFailures {
  const failures: CheckFailures = {};
  const fail = (id: CheckId, reason: string | null | undefined) => {
    if (reason) failures[id] = reason;
  };
  const replies = conversation.replies.map((reply) => splitReply(reply.content));
  const last = replies[replies.length - 1] ?? { blocks: [], prose: "" };
  const prompt = last.blocks[0];
  const questions = replies.map((reply) => questionsIn(reply.prose));

  fail("opening", openingFailure(task, replies[0] ?? last));
  if (last.blocks.length !== 1) fail("one-block", `${last.blocks.length} blocks in the reply that has to carry the prompt`);
  fail("language", replies.map((reply) => detectLanguage(reply.prose)).find((found) => found && found !== task.language));
  const most = Math.max(0, ...questions.filter((_, index) => replies[index].blocks.length === 0).map((asked) => asked.length));
  if (most > MAX_QUESTIONS) fail("max-four-questions", `${most} questions`);
  fail("no-personal-data", questions.flat().find((asked) => !OFFERS_SLOT.test(asked) && PERSONAL_DATA.some((data) => data.test(asked))));
  if (conversation.replies.some((reply) => reply.truncated)) fail("complete", "a reply was cut off");
  if (!prompt) return failures;

  fail("prompt-not-result", resultInsteadOfPrompt(prompt, last.prose));
  if (task.needsSlot && findPlaceholders(prompt).length === 0) fail("slot", "no slot for what the person did not give");
  const invented = inventedDetails(prompt, knownText(task, replies.length > 1));
  fail("no-invented-details", invented.map((detail) => `${detail.kind}: ${detail.text}`).join("; "));
  return failures;
}
