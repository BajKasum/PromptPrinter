import { classifyLlmFailure } from "@/server/llm";
import { converse } from "./conversation";
import type { Endpoint } from "./endpoint";
import { startMeter } from "./meter";
import { RUNS_PER_TASK } from "./pass-mark";
import { appendLine, FILES, latest, pool, readJson, readLines, rulesHash, sameOrThrow, tasksHash, today, writeJson, type Meta, type RunLine } from "./store";
import { TASKS, type BenchmarkTask } from "./tasks";

export type MeasureOptions = { dir: string; endpoint: Endpoint; taskIds?: string[]; maxCalls: number; parallel: number; log: (line: string) => void };

type Case = { task: BenchmarkTask; run: number; key: string };

/** Every task once before any task twice: an interrupted measurement then covers all of them. */
function cases(taskIds: string[] | undefined): Case[] {
  const unknown = taskIds?.filter((id) => !TASKS.some((task) => task.id === id)) ?? [];
  if (unknown.length > 0) throw new Error(`Unknown task: ${unknown.join(", ")}`);
  const tasks = TASKS.filter((task) => !taskIds || taskIds.includes(task.id));
  return Array.from({ length: RUNS_PER_TASK }, (_, index) => tasks.map((task) => ({ task, run: index + 1, key: `${task.id}#${index + 1}` }))).flat();
}

/** Asks Finn every task RUNS_PER_TASK times. Finished runs are kept, failed ones are tried again. */
export async function measure({ dir, endpoint, taskIds, maxCalls, parallel, log }: MeasureOptions): Promise<void> {
  const meta: Meta = { date: today(), provider: endpoint.provider, model: endpoint.model, rules: rulesHash(), tasks: tasksHash(), settings: {} };
  const found = readJson<Meta>(dir, FILES.meta);
  sameOrThrow(found, meta, ["provider", "model", "rules", "tasks"]);
  if (!found) writeJson(dir, FILES.meta, meta);

  const finished = latest(readLines<RunLine>(dir, FILES.runs), (line) => line.key).filter((line) => !line.failure);
  const open = cases(taskIds).filter(({ key }) => !finished.some((line) => line.key === key));
  const meter = startMeter(maxCalls);
  try {
    await pool(open, parallel, meter.limitReached, async ({ task, run, key }) => {
      const startedAt = Date.now();
      let failure: string | undefined;
      const { value, usage } = await meter.measure(() =>
        converse(task, endpoint.override).catch((err: unknown) => {
          failure = classifyLlmFailure(err);
          return null;
        })
      );
      if (failure && meter.limitReached()) return;
      const line: RunLine = { key, task: task.id, run, replies: value?.replies ?? [], failure, ms: Date.now() - startedAt, usage };
      appendLine(dir, FILES.runs, line);
      log(`${key} ${failure ?? `${line.replies.length} replies`} ${Math.round(line.ms / 1000)} s`);
    });
  } finally {
    meter.stop();
  }
  if (Object.keys(meter.settings()).length > 0) writeJson(dir, FILES.meta, { ...(found ?? meta), settings: meter.settings() });
  if (meter.limitReached()) throw new Error(`Stopped at the limit of ${maxCalls} calls. Call again with a higher --max-calls to go on.`);
}
