import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BASELINE_MODELS, SCORING_MODEL } from "./models";
import { renderReport } from "./report";
import { evaluate, type Result } from "./result";
import { FILES, readJson, readLines, tasksHash, type Meta, type RunLine, type ScoreLine, type Scoring } from "./store";

// The committed measurements: nobody can edit a number in them without the recorded replies saying something else.

const ROOT = path.join(process.cwd(), "tests/benchmark/results");
const folders = readdirSync(ROOT).map((name) => path.join(ROOT, name));

function recorded(dir: string) {
  const meta = readJson<Meta>(dir, FILES.meta);
  if (!meta) throw new Error(`${dir} holds no measurement.`);
  return { meta, runs: readLines<RunLine>(dir, FILES.runs), scoring: readJson<Scoring>(dir, FILES.scoring), scores: readLines<ScoreLine>(dir, FILES.scores) };
}

describe("committed measurements", () => {
  it("has one for every baseline model, scored by the chosen model", () => {
    const found = folders.map(recorded);
    for (const { model } of BASELINE_MODELS) {
      expect(found.some(({ meta, scoring }) => meta.model === model && scoring?.model === SCORING_MODEL.model)).toBe(true);
    }
  });

  // With other tasks the old replies cannot be judged again; such a measurement stays as the record it is.
  it.each(folders.filter((dir) => recorded(dir).meta.tasks === tasksHash()).map((dir) => [path.basename(dir), dir]))(
    "%s: the numbers and the report follow from the recorded lines",
    (_, dir) => {
      const result = evaluate(recorded(dir));
      expect(readJson<Result>(dir, FILES.result)).toEqual(JSON.parse(JSON.stringify(result)));
      expect(readFileSync(path.join(dir, FILES.report), "utf8").replace(/\r\n/g, "\n")).toBe(renderReport(result));
    }
  );
});
