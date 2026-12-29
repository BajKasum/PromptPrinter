import { writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { resolveEndpoint } from "./endpoint";
import { measure } from "./measure";
import { SCORING_MODEL } from "./models";
import { renderReport, summary } from "./report";
import { evaluate, type Result } from "./result";
import { score } from "./score";
import { buildSheet } from "./sheet";
import { FILES, readJson, readLines, writeJson, type Meta, type RunLine, type ScoreLine, type Scoring } from "./store";

// The commands of `npm run benchmark -- <command>`. The README explains them.

const USAGE = `Usage: npm run benchmark -- <command> --out <folder> [options]

  run      ask Finn every task three times
  score    let a second model score the replies
  report   write result.json and RESULT.md, no model involved
  sheet    write the sheet for a person: --out <folder> --from <measurement> --from <measurement>

  --provider   anthropic, openai, gemini or custom; without it the server's own setting
  --model      the model to ask; for score without it ${SCORING_MODEL.model}
  --tasks      only these, separated by commas
  --max-calls  stop after this many calls (default 150)
  --parallel   conversations at the same time (default 3)
  --baseline   folder of an earlier measurement of the same model, for report`;

const OPTIONS = {
  out: { type: "string" },
  provider: { type: "string" },
  model: { type: "string" },
  tasks: { type: "string" },
  "max-calls": { type: "string", default: "150" },
  parallel: { type: "string", default: "3" },
  baseline: { type: "string" },
  from: { type: "string", multiple: true },
} as const;

function wholeNumber(name: string, value: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new Error(`--${name} has to be a whole number above 0.`);
  return Number(value);
}

export function report(dir: string, baselineDir?: string): Result {
  const meta = readJson<Meta>(dir, FILES.meta);
  if (!meta) throw new Error(`${dir} holds no measurement.`);
  const baseline = baselineDir ? readJson<Result>(baselineDir, FILES.result) : undefined;
  if (baseline === null) throw new Error(`${baselineDir} holds no ${FILES.result}.`);
  const measurement = {
    meta,
    runs: readLines<RunLine>(dir, FILES.runs),
    scoring: readJson<Scoring>(dir, FILES.scoring),
    scores: readLines<ScoreLine>(dir, FILES.scores),
  };
  const result = evaluate(measurement, baseline);
  writeJson(dir, FILES.result, result);
  writeFileSync(path.join(dir, FILES.report), renderReport(result));
  return result;
}

function sheet(dir: string, from: string[]): void {
  if (from.length === 0) throw new Error("--from is missing.");
  const { sheet: text, key } = buildSheet(from, (folder) => path.basename(folder));
  writeJson(dir, "key.json", key);
  writeFileSync(path.join(dir, "SHEET.md"), text);
}

export async function main(args: string[], log: (line: string) => void): Promise<void> {
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  const [command] = positionals;
  if (positionals.length !== 1 || !["run", "score", "report", "sheet"].includes(command)) throw new Error(USAGE);
  if (!values.out) throw new Error("--out is missing: the folder of the measurement.");
  const dir = path.resolve(values.out);
  const limits = { maxCalls: wholeNumber("max-calls", values["max-calls"]), parallel: wholeNumber("parallel", values.parallel), log };

  if (command === "run") {
    await measure({ dir, endpoint: resolveEndpoint(values), taskIds: values.tasks?.split(","), ...limits });
  } else if (command === "score") {
    // Only the server's own endpoint has a default: another provider does not know that model.
    const model = values.model ?? (values.provider ? undefined : SCORING_MODEL.model);
    await score({ dir, endpoint: resolveEndpoint({ provider: values.provider, model }), ...limits });
  } else if (command === "report") {
    log(summary(report(dir, values.baseline && path.resolve(values.baseline))));
  } else {
    sheet(dir, (values.from ?? []).map((folder) => path.resolve(folder)));
  }
}
