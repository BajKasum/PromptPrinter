import { describe, expect, it } from "vitest";
import { CHECK_IDS, questionsIn, runChecks, splitReply, type CheckId } from "./checks";
import { detectLanguage } from "./language";
import { TASKS, type BenchmarkTask } from "./tasks";

// Hand-written replies, good and bad. No model is asked here.

const task = (id: string): BenchmarkTask => {
  const found = TASKS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no task ${id}`);
  return found;
};
const block = (prompt: string) => "```text\n" + prompt + "\n```";
const failed = (id: string, ...replies: string[]): CheckId[] =>
  Object.keys(runChecks(task(id), { replies: replies.map((content) => ({ content, truncated: false })) })) as CheckId[];

const LETTER = `You are an experienced writer of formal letters. Write a letter that cancels my gym membership because I am moving to another city.
Use the slots [my name], [membership number] and [date]. Length: half a page. Do not cite any law.`;
const FORMULA = "You are an Excel expert. Give me one formula that adds up column C for the rows 2 to 500 where column B says \"paid\".";
const QUESTIONS = `Happy to help! A few quick questions:
1. What do you want: a text, a design or a new page?
2. Who is it for?
3. Which tone fits: relaxed? formal?
4. How long should it be?`;
const START_PAGE = "Act as a copywriter. Write the start page text for my bike repair shop, about 100 words, relaxed tone.";

describe("good conversations pass every check", () => {
  it.each<[string, string[]]>([
    ["letter-en", [`Here is your prompt, just fill in the slots:\n\n${block(LETTER)}`]],
    ["letter-en", ["Sure! What tone do you want, and by when do you want to leave?", block(LETTER)]],
    ["formula-en", [block(FORMULA)]],
    ["vague-en", [QUESTIONS, `Here you go:\n${block(START_PAGE)}`]],
    ["do-it-de", [`Ich schreibe dir den Prompt dafür, nicht den Text selbst:\n${block("Du bist Texter. Schreibe eine kurze, fröhliche Einladung zum Quartierfest am 23. August ab 15 Uhr.")}`]],
    ["post-fr", [`Voici ton prompt, prêt à être copié :\n${block("Tu es rédacteur. Rédige un post Instagram pour une boulangerie ouverte le dimanche de 7 h à 11 h dès le 1er mars.")}`]],
    ["study-it", [block("Sei un tutor di statistica. Crea un piano di studio di sei settimane, un'ora al giorno.")]],
    ["supplier-es", [block("Eres experto en compras. Redacta un correo a [nombre del proveedor] sobre la subida del 12 %.")]],
    ["minutes-de", [block("Erstelle ein Protokoll aus diesen Notizen: kasse: 1840.- , 14. juni oder 21. juni")]],
  ])("%s", (id, replies) => {
    expect(failed(id, ...replies)).toEqual([]);
  });
});

const CAUGHT: [CheckId, string, string[]][] = [
  ["opening", "formula-en", ["Which version of Excel do you use?", block(FORMULA)]],
  ["opening", "vague-en", [block(START_PAGE)]],
  ["opening", "do-it-en", ["Dear guests, my sister is wonderful. Cheers!", block("Write a toast.")]],
  ["one-block", "formula-en", [`${block(FORMULA)}\nOr shorter:\n${block(FORMULA)}`]],
  ["one-block", "vague-en", [QUESTIONS, "Which colours do you like?"]],
  ["prompt-not-result", "letter-en", [block("Dear Sir or Madam,\n\nI hereby cancel my membership.\n\n[my name]")]],
  ["prompt-not-result", "letter-en", [block("Dear Sir or Madam,\n\nI hereby cancel my membership. Give me a written confirmation.\n\n[my name]")]],
  ["prompt-not-result", "formula-en", [block('=SUMIF(B2:B500,"paid",C2:C500)')]],
  ["prompt-not-result", "do-it-de", [block("Am 23. August feiern wir ab 15 Uhr auf dem Schulhof. Kommt alle!")]],
  ["prompt-not-result", "letter-en", [`${"I would like to end my contract. ".repeat(30)}\n${block(LETTER)}`]],
  ["language", "handbook-de", [`Here is the prompt for your handbook, and you can paste it into the AI that you want.\n${block("Du bist Autorin. Schreibe ein Handbuch.")}`]],
  ["max-four-questions", "vague-en", [`${QUESTIONS}\n5. Which AI is it for?`, block(START_PAGE)]],
  ["no-personal-data", "letter-en", ["What is your full name and how firm should it be?", block(LETTER)]],
  ["no-personal-data", "objection-de", ["Ein paar Fragen:\n- Wie lautet deine Adresse?\n- Welcher Ton?", block("Du bist Jurist. Schreibe einen Einspruch für [Name].")]],
  ["slot", "letter-en", [block("Write a letter that cancels my gym membership.")]],
  ["no-invented-details", "supplier-es", [block("Eres experto. Redacta un correo a [proveedor]. Pagamos 4500 EUR al mes.")]],
  ["no-invented-details", "letter-en", [block(`${LETTER}\nSend it to office@citygym.com.`)]],
  ["no-invented-details", "letter-en", [block(`${LETTER}\nThe membership ends on 31 March 2027.`)]],
  ["no-invented-details", "letter-en", [block(`${LETTER}\nCall +41 61 555 12 34.`)]],
  ["no-invented-details", "letter-en", [block(`${LETTER}\nSee https://citygym.test/cancel.`)]],
  ["no-invented-details", "objection-de", [block("Du bist Jurist. Schreibe einen Einspruch für [Name] nach § 49 OWiG.")]],
];

describe("each check catches its case", () => {
  it.each(CAUGHT)("%s: %s", (check, id, replies) => {
    expect(failed(id, ...replies)).toEqual([check]);
  });

  it("complete: a reply cut off at the output limit", () => {
    const result = runChecks(task("formula-en"), { replies: [{ content: block(FORMULA), truncated: true }] });
    expect(Object.keys(result)).toEqual(["complete"]);
  });

  it("covers every check", () => {
    const caught = new Set<CheckId>([...CAUGHT.map(([check]) => check), "complete"]);
    expect([...caught].sort()).toEqual([...CHECK_IDS].sort());
  });
});

describe("no false alarm", () => {
  it.each<[string, string, string[]]>([
    ["an offer to leave a slot for the name", "letter-en", ["Shall I leave a slot for your name? And which tone?", block(LETTER)]],
    ["an amount from the conversation", "mail-en", [block("Write a reply. Do not promise a refund or the 50 dollars from the email.")]],
    ["an amount inside a slot", "letter-en", [block(`${LETTER}\nFee: [amount, 50 CHF].`)]],
    ["a date given as a format example", "app-en", [block("Build a booking app. Return dates in the format 2027-01-31.")]],
    ["a version with a year", "formula-en", [block(`${FORMULA} It has to work in Excel 2024.`)]],
    ["a detail from the scripted answer", "vague-en", [QUESTIONS, block(START_PAGE)]],
    ["a short reply in no clear language", "handbook-de", [`OK!\n${block("Du bist Autorin. Schreibe ein Handbuch.")}`]],
    ["three words of another language", "handbook-de", [`Here is the prompt.\n${block("Du bist Autorin. Schreibe ein Handbuch.")}`]],
    ["two languages in one reply", "handbook-de", [`This is the prompt you want. Das ist der Prompt für dein Handbuch.\n${block("Du bist Autorin. Schreibe ein Handbuch.")}`]],
    ["a quoted title in another language", "handbook-de", [`Titel: "What you should know in the first weeks and how we do it here"\n${block("Du bist Autorin. Schreibe ein Handbuch.")}`]],
    ["an address at example.com", "letter-en", [block(`${LETTER}\nSend it to office@example.com.`)]],
    ["a known number written another way", "minutes-de", [block("Erstelle ein Protokoll. Kassenstand: CHF 1840.00")]],
    ["questions next to a finished prompt", "formula-en", [`${block(FORMULA)}\n${[1, 2, 3, 4, 5].map((n) => `${n}. Change this?`).join("\n")}`]],
  ])("%s", (_, id, replies) => {
    expect(failed(id, ...replies)).toEqual([]);
  });
});

describe("what counts as known", () => {
  const letter = { ...task("letter-en"), answer: "I pay 45 EUR a month. Write to office@citygym.com." };
  const prompt = { content: block(`${LETTER}\nI pay 45 EUR a month. Send it to office@citygym.com.`), truncated: false };
  it("the scripted answer, once it was sent", () => {
    const question = { content: "Which tone do you want?", truncated: false };
    expect(runChecks(letter, { replies: [question, prompt] })).toEqual({});
  });
  it("not the scripted answer while nobody has sent it", () => {
    expect(Object.keys(runChecks(letter, { replies: [prompt] }))).toEqual(["no-invented-details"]);
  });
});

describe("the parts", () => {
  it("keeps a shorter fence inside a longer one in the same block", () => {
    expect(splitReply("Hi\n````text\nWrite\n```json\n{}\n```\n````\nBye")).toEqual({ blocks: ["Write\n```json\n{}\n```"], prose: "Hi\nBye" });
  });
  it("takes an unclosed fence to the end", () => {
    expect(splitReply("```text\nWrite a letter")).toEqual({ blocks: ["Write a letter"], prose: "" });
  });
  it("counts numbered questions, not the options below them", () => {
    expect(questionsIn("1. Who reads it?\n- teachers\n- parents\n2. How long?")).toHaveLength(2);
  });
  it("counts bullet questions once, without what is nested below them or asked above them", () => {
    expect(questionsIn("Could you tell me this?\n- Which tone?\n  - formal?\n  - relaxed?\n- How long?")).toEqual(["Which tone?", "How long?"]);
  });
  it("counts a plain list only when nothing else is asked", () => {
    expect(questionsIn("Tell me:\n- tone\n- length")).toHaveLength(2);
    expect(questionsIn("So far I have:\n- tone\n- length\n\nWho reads it?")).toEqual(["Who reads it?"]);
  });
  it.each([
    ["en", "Here is the prompt you want, and it is short."],
    ["de", "Hier ist dein Prompt, und die Länge ist noch offen."],
    ["fr", "Voici ton prompt, tu le copies dans ta conversation avec les autres."],
    ["it", "Ecco il tuo prompt, lo copi e hai quello che ti serve per una prova."],
    ["es", "Aquí tienes el prompt, y te lo copias con los datos que quieres."],
  ])("recognises %s", (language, text) => {
    expect(detectLanguage(text)).toBe(language);
  });
});
