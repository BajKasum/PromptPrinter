import { chatCompleteStream, classifyLlmFailure } from "@/server/llm";
import type { Endpoint } from "./endpoint";
import { startMeter } from "./meter";
import { instructionsHash, readVerdicts, SCORING_INSTRUCTIONS, scoringRequest } from "./scoring-request";
import {
  appendLine,
  conversationHash,
  FILES,
  latest,
  pool,
  readJson,
  readLines,
  sameOrThrow,
  shuffled,
  today,
  writeJson,
  type RunLine,
  type ScoreLine,
  type Scoring,
  type Verdict,
} from "./store";
import { TASKS } from "./tasks";

export type ScoreOptions = { dir: string; endpoint: Endpoint; maxCalls: number; parallel: number; log: (line: string) => void };

/** Every fifth conversation is scored twice: how often the second model agrees with itself is the least one has to know about it. */
const REPEATED_SHARE = 0.2;
/** An answer that is no usable JSON is asked for again. */
const ATTEMPTS = 3;

type Case = { line: RunLine; pass: 1 | 2; id: string };

const scoreId = (line: { key: string; pass: number }) => `${line.key}/${line.pass}`;

/** Mixed, so that three runs of one task are not scored one after the other. */
function cases(runs: RunLine[]): Case[] {
  const repeated = shuffled(runs, "repeat", (line) => line.key).slice(0, Math.round(runs.length * REPEATED_SHARE));
  const all = [...runs.map((line) => ({ line, pass: 1 as const })), ...repeated.map((line) => ({ line, pass: 2 as const }))];
  return shuffled(all.map((entry) => ({ ...entry, id: scoreId({ key: entry.line.key, pass: entry.pass }) })), "order", (entry) => entry.id);
}

async function scoreOnce({ line, id }: Case, endpoint: Endpoint): Promise<Verdict[]> {
  const task = TASKS.find((candidate) => candidate.id === line.task);
  if (!task) throw new Error(`Unknown task: ${line.task}`);
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const { content, order } = scoringRequest(task, line.replies, id);
    let answer = "";
    const stream = chatCompleteStream({ system: SCORING_INSTRUCTIONS, messages: [{ role: "user", content }], override: endpoint.override });
    for await (const chunk of stream) answer += chunk;
    const verdicts = readVerdicts(answer, order);
    if (verdicts) return verdicts;
  }
  throw new Error("no usable answer");
}

/** Scores every finished run of the folder. It reads the replies only: which model wrote them stands in a file it does not open. */
export async function score({ dir, endpoint, maxCalls, parallel, log }: ScoreOptions): Promise<void> {
  const scoring: Scoring = { date: today(), provider: endpoint.provider, model: endpoint.model, instructions: instructionsHash(), settings: {} };
  const found = readJson<Scoring>(dir, FILES.scoring);
  sameOrThrow(found, scoring, ["provider", "model", "instructions"]);
  if (!found) writeJson(dir, FILES.scoring, scoring);

  const runs = latest(readLines<RunLine>(dir, FILES.runs), (line) => line.key).filter((line) => !line.failure);
  if (runs.length === 0) throw new Error("There are no finished runs in this folder.");
  const scored = latest(readLines<ScoreLine>(dir, FILES.scores), scoreId).filter((line) => !line.failure);
  const isScored = ({ line, id }: Case) =>
    scored.some((done) => scoreId(done) === id && done.conversation === conversationHash(line.replies));
  const meter = startMeter(maxCalls);
  try {
    await pool(cases(runs).filter((entry) => !isScored(entry)), parallel, meter.limitReached, async (entry) => {
      let failure: string | undefined;
      const { value, usage } = await meter.measure(() =>
        scoreOnce(entry, endpoint).catch((err: unknown) => {
          failure = err instanceof Error && err.message === "no usable answer" ? err.message : classifyLlmFailure(err);
          return null;
        })
      );
      if (failure && meter.limitReached()) return;
      const conversation = conversationHash(entry.line.replies);
      const line: ScoreLine = { key: entry.line.key, pass: entry.pass, conversation, verdicts: value ?? [], failure, usage };
      appendLine(dir, FILES.scores, line);
      log(`${entry.id} ${failure ?? `${line.verdicts.filter((verdict) => verdict.met).length} of ${line.verdicts.length}`}`);
    });
  } finally {
    meter.stop();
  }
  if (Object.keys(meter.settings()).length > 0) writeJson(dir, FILES.scoring, { ...(found ?? scoring), settings: meter.settings() });
  if (meter.limitReached()) throw new Error(`Stopped at the limit of ${maxCalls} calls. Call again with a higher --max-calls to go on.`);
}
