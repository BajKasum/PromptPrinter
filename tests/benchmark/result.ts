import { runChecks, type CheckFailures, type CheckId } from "./checks";
import { BASELINE_MODELS, SCORING_MODEL } from "./models";
import { PASS_MARK, RUNS_PER_TASK } from "./pass-mark";
import { criteriaOf } from "./scoring-request";
import { conversationHash, latest, type Meta, type RunLine, type ScoreLine, type Scoring } from "./store";
import { TASKS, type BenchmarkTask } from "./tasks";
import type { Usage } from "./meter";

// Turns the recorded lines into numbers and a verdict. No model is asked, so the same lines always give the same result.

export type Share = { met: number; of: number };
export type RunResult = { run: number; failure?: string; checks: CheckFailures; criteria: Share | null };
export type TaskResult = {
  id: string;
  runs: RunResult[];
  /** Checks that failed in every run, the pattern the pass mark does not allow. */
  alwaysFailing: CheckId[];
  /** Statements that were not met, with how often. */
  unmet: { criterion: string; times: number; of: number }[];
};
export type Result = {
  verdict: "passed" | "failed" | "invalid";
  reasons: string[];
  meta: Meta;
  scoring: Scoring | null;
  codeChecks: Share;
  criteria: Share;
  /** Both shares per round 1 to 3: how much a single round would have been off. */
  rounds: { run: number; codeChecks: Share; criteria: Share }[];
  checkFailures: Partial<Record<CheckId, number>>;
  missingRuns: number;
  unscoredRuns: number;
  /** Statements judged the same in both scorings of the conversations that were scored twice. */
  selfAgreement: Share;
  /** US dollars at list price, null when a price or a token count is unknown. */
  cost: { runs: number | null; scoring: number | null };
  usage: { runs: Usage; scoring: Usage };
  tasks: TaskResult[];
};

export type Measurement = { meta: Meta; runs: RunLine[]; scoring: Scoring | null; scores: ScoreLine[] };

export const shareOf = ({ met, of }: Share) => (of === 0 ? 0 : met / of);
const EMPTY: Share = { met: 0, of: 0 };
const sum = (shares: (Share | null)[]) =>
  shares.reduce<Share>((total, share) => ({ met: total.met + (share?.met ?? 0), of: total.of + (share?.of ?? 0) }), EMPTY);
const count = <T>(items: T[], met: (item: T) => boolean): Share => ({ met: items.filter(met).length, of: items.length });
const passes = (run: RunResult) => Object.keys(run.checks).length === 0;

function taskResult(task: BenchmarkTask, runs: RunLine[], scoreOf: (line: RunLine) => ScoreLine | undefined): TaskResult {
  const criteria = criteriaOf(task);
  const lines = runs.filter((line) => line.task === task.id).sort((a, b) => a.run - b.run);
  const results = lines.map((line): RunResult => {
    if (line.failure) return { run: line.run, failure: line.failure, checks: {}, criteria: null };
    const verdicts = scoreOf(line)?.verdicts;
    return { run: line.run, checks: runChecks(task, line), criteria: verdicts ? count(verdicts, (verdict) => verdict.met) : null };
  });
  const finished = results.filter((run) => !run.failure);
  const failing = (Object.keys(finished[0]?.checks ?? {}) as CheckId[]).filter((id) => finished.every((run) => run.checks[id]));
  const scored = lines.flatMap((line) => scoreOf(line) ?? []);
  const unmet = criteria.map((criterion, index) => ({
    criterion,
    times: scored.filter((line) => line.verdicts.some((verdict) => verdict.criterion === index && !verdict.met)).length,
    of: scored.length,
  }));
  return { id: task.id, runs: results, alwaysFailing: failing, unmet: unmet.filter((entry) => entry.times > 0) };
}

function totalUsage(lines: { usage: Usage }[]): Usage {
  const total: Usage = { calls: 0, input: 0, output: 0, unreported: 0 };
  for (const { usage } of lines) for (const name of Object.keys(total) as (keyof Usage)[]) total[name] += usage[name];
  return total;
}

function cost(usage: Usage, model: string | undefined): number | null {
  const price = [...BASELINE_MODELS, SCORING_MODEL].find((priced) => priced.model === model)?.price;
  if (!price || usage.unreported > 0) return null;
  return Math.round(((usage.input * price.input + usage.output * price.output) / 1e6) * 1e4) / 1e4;
}

function agreement(scores: ScoreLine[]): Share {
  const second = scores.filter((line) => line.pass === 2);
  return sum(
    second.map((line) => {
      const first = scores.find((other) => other.pass === 1 && other.key === line.key && other.conversation === line.conversation);
      return first ? count(line.verdicts, (verdict) => first.verdicts.some((other) => other.criterion === verdict.criterion && other.met === verdict.met)) : null;
    })
  );
}

type Judged = Omit<Result, "verdict" | "reasons">;

/** Why the result says nothing: too much of it is missing. */
function gaps(result: Judged): string[] {
  const allowed = Math.floor(PASS_MARK.missingRuns * TASKS.length * RUNS_PER_TASK);
  const reasons: string[] = [];
  if (result.missingRuns > allowed) reasons.push(`${result.missingRuns} runs are missing, at most ${allowed} may be`);
  if (result.unscoredRuns > allowed) reasons.push(`${result.unscoredRuns} runs are not scored, at most ${allowed} may be`);
  return reasons;
}

function belowPassMark(result: Judged): string[] {
  const reasons: string[] = [];
  const below = (name: string, share: Share, mark: number) => {
    if (shareOf(share) < mark) reasons.push(`${name}: ${percent(share)}, the pass mark is ${Math.round(mark * 100)} %`);
  };
  below("code checks", result.codeChecks, PASS_MARK.codeChecks);
  below("criteria", result.criteria, PASS_MARK.criteria);
  const patterns = result.tasks.filter((task) => task.alwaysFailing.length > 0);
  if (patterns.length > PASS_MARK.tasksFailingEveryRun) {
    reasons.push(`the same check fails in every run of ${patterns.map((task) => `${task.id} (${task.alwaysFailing.join(", ")})`).join(", ")}`);
  }
  return reasons;
}

/** How far a result fell below an earlier one. Throws when the two cannot be compared. */
export function dropsFrom(baseline: Result, result: Judged): string[] {
  const same =
    baseline.meta.model === result.meta.model &&
    baseline.meta.provider === result.meta.provider &&
    baseline.meta.tasks === result.meta.tasks &&
    baseline.scoring?.model === result.scoring?.model &&
    baseline.scoring?.instructions === result.scoring?.instructions;
  if (!same) throw new Error("The baseline was measured with another model, other tasks or another scoring.");
  return (["codeChecks", "criteria"] as const)
    .filter((name) => shareOf(baseline[name]) - shareOf(result[name]) > PASS_MARK.maxDropFromBaseline)
    .map((name) => `${name === "codeChecks" ? "code checks" : "criteria"}: ${percent(result[name])}, the baseline has ${percent(baseline[name])}`);
}

export const percent = (share: Share) => `${(shareOf(share) * 100).toFixed(1)} % (${share.met} of ${share.of})`;

export function evaluate({ meta, runs: allRuns, scoring, scores: allScores }: Measurement, baseline?: Result): Result {
  const runs = latest(allRuns, (line) => line.key);
  const scores = latest(allScores, (line) => `${line.key}/${line.pass}`).filter((line) => !line.failure);
  const scoreOf = (line: RunLine) =>
    scores.find((score) => score.pass === 1 && score.key === line.key && score.conversation === conversationHash(line.replies));
  const tasks = TASKS.map((task) => taskResult(task, runs, scoreOf));
  const finished = tasks.flatMap((task) => task.runs).filter((run) => !run.failure);
  const checkFailures: Result["checkFailures"] = {};
  for (const run of finished) for (const id of Object.keys(run.checks) as CheckId[]) checkFailures[id] = (checkFailures[id] ?? 0) + 1;
  const usage = { runs: totalUsage(allRuns), scoring: totalUsage(allScores) };
  const judged: Judged = {
    meta,
    scoring,
    codeChecks: count(finished, passes),
    criteria: sum(finished.map((run) => run.criteria)),
    rounds: Array.from({ length: RUNS_PER_TASK }, (_, index) => {
      const round = finished.filter((run) => run.run === index + 1);
      return { run: index + 1, codeChecks: count(round, passes), criteria: sum(round.map((run) => run.criteria)) };
    }),
    checkFailures,
    missingRuns: TASKS.length * RUNS_PER_TASK - finished.length,
    unscoredRuns: finished.filter((run) => !run.criteria).length,
    selfAgreement: agreement(scores),
    cost: { runs: cost(usage.runs, meta.model), scoring: cost(usage.scoring, scoring?.model) },
    usage,
    tasks,
  };
  const missing = gaps(judged);
  const reasons = missing.length > 0 ? missing : [...belowPassMark(judged), ...(baseline ? dropsFrom(baseline, judged) : [])];
  return { verdict: missing.length > 0 ? "invalid" : reasons.length > 0 ? "failed" : "passed", reasons, ...judged };
}
