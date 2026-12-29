import { conversationHash, latest, readJson, readLines, shuffled, FILES, type Meta, type RunLine, type ScoreLine, type Verdict } from "./store";
import { criteriaOf } from "./scoring-request";
import { TASKS, type BenchmarkTask } from "./tasks";

// The sheet a person fills in, to see how far the second model's verdicts can be trusted. It names neither the model nor what was
// decided; both stand in a key file that is opened afterwards.

const CASES = 10;
const STATEMENTS = 3;
const SEED = "human-check";

type Candidate = { dir: string; model: string; line: RunLine; verdicts: Verdict[] };
type Case = Candidate & { task: BenchmarkTask; asked: Verdict[] };
export type SheetKey = { case: number; folder: string; model: string; run: string; statements: { n: number; criterion: string; met: boolean; evidence: string }[] }[];

function candidates(dir: string): Candidate[] {
  const model = readJson<Meta>(dir, FILES.meta)?.model;
  if (!model) throw new Error(`${dir} holds no measurement.`);
  const scores = latest(readLines<ScoreLine>(dir, FILES.scores), (line) => `${line.key}/${line.pass}`).filter((line) => !line.failure && line.pass === 1);
  return latest(readLines<RunLine>(dir, FILES.runs), (line) => line.key).flatMap((line) => {
    const scored = scores.find((score) => score.key === line.key && score.conversation === conversationHash(line.replies));
    return line.failure || !scored ? [] : [{ dir, model, line, verdicts: scored.verdicts }];
  });
}

/** At most one statement that was judged not met, when there is one: a sheet of nothing but met ones would show no error. */
function statements({ line, verdicts }: Candidate): Verdict[] {
  const mixed = shuffled(verdicts, `${SEED}/${line.key}`, (verdict) => String(verdict.criterion));
  const unmet = mixed.filter((verdict) => !verdict.met).slice(0, 1);
  const met = mixed.filter((verdict) => verdict.met).slice(0, STATEMENTS - unmet.length);
  return [...unmet, ...met].sort((a, b) => a.criterion - b.criterion);
}

/** The folders take turns, and no task comes twice. */
function pick(dirs: string[]): Case[] {
  const open = dirs.map((dir) => shuffled(candidates(dir), `${SEED}/${dirs.indexOf(dir)}`, (entry) => entry.line.key));
  const picked: Case[] = [];
  for (let turn = 0; picked.length < CASES; turn++) {
    const found = open[turn % open.length].find((entry) => !picked.some((other) => other.line.task === entry.line.task));
    const task = TASKS.find((entry) => entry.id === found?.line.task);
    if (!found || !task) throw new Error(`There are not enough scored conversations for ${CASES} cases.`);
    picked.push({ ...found, task, asked: statements(found) });
  }
  return shuffled(picked, `${SEED}/order`, (entry) => entry.line.key);
}

const quoted = (text: string) => text.split("\n").map((line) => `> ${line}`.trimEnd()).join("\n");

function caseText({ task, line, asked }: Case, number: number): string {
  const messages = task.messages.map((message) => [message.role === "user" ? "Person" : "Finn, earlier", message.content]);
  line.replies.forEach((reply, index) => {
    if (index > 0) messages.push(["Person", task.answer]);
    messages.push(["Finn", reply.content]);
  });
  const conversation = messages.map(([who, text]) => `**${who}:**\n\n${quoted(text)}`);
  const lines = asked.map((verdict, index) => `| ${number}.${index + 1} | ${criteriaOf(task)[verdict.criterion]} | |`);
  return [`## Case ${number}`, ...conversation, ["| | Statement | true / false |", "| --- | --- | --- |", ...lines].join("\n")].join("\n\n");
}

const INTRO = `# Human check

Ten conversations with Finn, three statements each. Write "true" or "false" next to every statement, judged only by what stands in the
conversation. "The prompt" is the text in the code block of Finn's last message. Text in square brackets is a slot to fill in, not a
made-up fact. If one part of a statement does not hold, it is false.

Do not open \`key.json\` before you are done: it holds the verdicts of the scoring model.`;

export function buildSheet(dirs: string[], folderName: (dir: string) => string): { sheet: string; key: SheetKey } {
  const chosen = pick(dirs);
  const key = chosen.map(({ dir, model, line, task, asked }, index) => ({
    case: index + 1,
    folder: folderName(dir),
    model,
    run: line.key,
    statements: asked.map(({ criterion, met, evidence }, place) => ({ n: place + 1, criterion: criteriaOf(task)[criterion], met, evidence })),
  }));
  return { sheet: `${[INTRO, ...chosen.map((entry, index) => caseText(entry, index + 1))].join("\n\n")}\n`, key };
}
