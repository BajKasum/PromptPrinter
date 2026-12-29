import { CHECK_IDS } from "./checks";
import { PASS_MARK } from "./pass-mark";
import { percent, shareOf, type Result, type RunResult, type Share, type TaskResult } from "./result";

// The result as a page to read. Everything in it is computed in result.ts; here it is only put into words.

const VERDICT = {
  passed: "**Passed.**",
  failed: "**Not passed.**",
  invalid: "**Invalid: too much is missing to say either.**",
};

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");

const mark = (share: Share, wanted: number) => `${percent(share)} | ${Math.round(wanted * 100)} %`;
const dollars = (value: number | null) => (value === null ? "unknown" : `${value.toFixed(3)} USD`);
const thousands = (value: number) => value.toLocaleString("en-GB");
const settings = (sent: Record<string, unknown>) => (Object.keys(sent).length > 0 ? `\`${JSON.stringify(sent)}\`` : "not recorded");

function facts({ meta, scoring }: Result): string {
  const rows = [
    ["Measured on", meta.date],
    ["Model", `\`${meta.model}\` (${meta.provider})`],
    ["Scoring model", scoring ? `\`${scoring.model}\` (${scoring.provider}), ${scoring.date}` : "not scored yet"],
    ["Hash of the rules", `\`${meta.rules.slice(0, 16)}\``],
    ["Hash of the tasks", `\`${meta.tasks.slice(0, 16)}\``],
    ["Hash of the scoring instructions", scoring ? `\`${scoring.instructions.slice(0, 16)}\`` : "not scored yet"],
    ["Settings sent to the model", settings(meta.settings)],
    ["Settings sent to the scoring model", settings(scoring?.settings ?? {})],
  ];
  return table(["", ""], rows);
}

function shares(result: Result): string {
  const patterns = result.tasks.filter((task) => task.alwaysFailing.length > 0).length;
  return [
    "| | Result | Pass mark |",
    "| --- | --- | --- |",
    `| Runs in which every code check passes | ${mark(result.codeChecks, PASS_MARK.codeChecks)} |`,
    `| Criteria met, scored by the second model | ${mark(result.criteria, PASS_MARK.criteria)} |`,
    `| Tasks in which the same check fails in every run | ${patterns} | ${PASS_MARK.tasksFailingEveryRun} |`,
  ].join("\n");
}

const roundsTable = ({ rounds }: Result) =>
  table(["Round", "Code checks", "Criteria"], rounds.map((round) => [String(round.run), percent(round.codeChecks), percent(round.criteria)]));

function checkCell(run: RunResult): string {
  if (run.failure) return "missing";
  return Object.keys(run.checks).join(", ") || "ok";
}

const criteriaCell = (run: RunResult) => (run.criteria ? `${run.criteria.met}/${run.criteria.of}` : "–");

function taskTable({ tasks }: Result): string {
  const rows = tasks.map((task) => [`\`${task.id}\``, task.runs.map(checkCell).join(" · ") || "–", task.runs.map(criteriaCell).join(" · ") || "–"]);
  return table(["Task", "Code checks, run 1 · 2 · 3", "Criteria met"], rows);
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

function failedChecks({ tasks, checkFailures }: Result): string {
  const lines = tasks.flatMap((task) =>
    task.runs.flatMap((run) => Object.entries(run.checks).map(([id, reason]) => `- \`${task.id}\`, run ${run.run}, \`${id}\`: ${oneLine(reason)}`))
  );
  if (lines.length === 0) return "None.";
  const counts = CHECK_IDS.filter((id) => checkFailures[id]).map((id) => `\`${id}\` ${checkFailures[id]}`);
  return [`Runs per check: ${counts.join(", ")}.`, "", ...lines].join("\n");
}

function unmetCriteria({ tasks }: Result): string {
  const lines = (task: TaskResult) => task.unmet.map(({ criterion, times, of }) => `- \`${task.id}\`, ${times} of ${of}: ${criterion}`);
  return tasks.flatMap(lines).join("\n") || "None.";
}

function costs({ cost, usage }: Result): string {
  const row = (name: string, part: "runs" | "scoring") => [
    name,
    thousands(usage[part].calls),
    thousands(usage[part].input),
    thousands(usage[part].output),
    dollars(cost[part]),
  ];
  return table(["", "Calls", "Input tokens", "Output tokens", "Cost at list price"], [row("Runs", "runs"), row("Scoring", "scoring")]);
}

function steadiness({ selfAgreement, missingRuns, unscoredRuns }: Result): string {
  const agreement =
    selfAgreement.of === 0
      ? "No conversation was scored twice."
      : `Every fifth conversation was scored twice: the second model gave the same verdict for ${percent(selfAgreement)} of the statements.`;
  return `${agreement} Missing runs: ${missingRuns}. Runs without a scoring: ${unscoredRuns}.`;
}

export function renderReport(result: Result): string {
  const reasons = result.reasons.map((reason) => `- ${reason}`);
  const sections = [
    `# ${result.meta.model}, ${result.meta.date}`,
    [VERDICT[result.verdict], ...(reasons.length > 0 ? ["", ...reasons] : [])].join("\n"),
    "Written by `npm run benchmark -- report`. What the numbers mean and what they cannot show: [README](../../README.md).",
    facts(result),
    "## Against the pass mark",
    shares(result),
    "## Spread",
    `One round is every task once, so this is how far off a single run per task would have been.`,
    roundsTable(result),
    steadiness(result),
    "## Per task",
    taskTable(result),
    "## Failed code checks",
    failedChecks(result),
    "## Criteria not met",
    unmetCriteria(result),
    "## Cost",
    costs(result),
  ];
  return `${sections.join("\n\n")}\n`;
}

/** The one line a command prints at the end. */
export const summary = (result: Result) =>
  `${result.verdict}: code checks ${(shareOf(result.codeChecks) * 100).toFixed(1)} %, criteria ${(shareOf(result.criteria) * 100).toFixed(1)} %`;
