import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckId } from "./checks";
import { PASS_MARK, RUNS_PER_TASK } from "./pass-mark";
import { renderReport } from "./report";
import { evaluate, type Measurement } from "./result";
import { criteriaOf } from "./scoring-request";
import { buildSheet } from "./sheet";
import { appendLine, conversationHash, FILES, writeJson, type RunLine, type ScoreLine } from "./store";
import { TASKS } from "./tasks";

// The verdict at the edges of the pass mark. checks.ts has tests of its own, so here a reply simply names the check it fails.

vi.mock("./checks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./checks")>()),
  runChecks: (_: unknown, { replies }: RunLine) => {
    const id = /fails (\S+)/.exec(replies[0].content)?.[1];
    return id ? { [id]: "because of this" } : {};
  },
}));

const CHECK: CheckId = "one-block";
const usage = { calls: 1, input: 1000, output: 1000, unreported: 0 };

/** A full measurement in which everything holds. The tests below break single lines of it. */
function measurement(): Measurement & { scoring: NonNullable<Measurement["scoring"]> } {
  const common = { date: "2026-01-01", provider: "zai", settings: {} };
  const runs = TASKS.flatMap((task) =>
    Array.from({ length: RUNS_PER_TASK }, (_, index): RunLine => {
      const run = index + 1;
      return { key: `${task.id}#${run}`, task: task.id, run, replies: [{ content: `${task.id} ${run}`, truncated: false }], ms: 1, usage };
    })
  );
  const scores = runs.map((line): ScoreLine => {
    const criteria = criteriaOf(TASKS.find((task) => task.id === line.task)!);
    const verdicts = criteria.map((_, criterion) => ({ criterion, met: true, evidence: "quote-of-the-model" }));
    return { key: line.key, pass: 1, conversation: conversationHash(line.replies), verdicts, usage };
  });
  return {
    meta: { ...common, model: "glm-4.5-air", rules: "r", tasks: "t" },
    scoring: { ...common, model: "glm-5.2", instructions: "i" },
    runs,
    scores,
  };
}

/** The n-th runs in an order that breaks every task once before any task twice. */
const spread = (runs: RunLine[]) => [...runs].sort((a, b) => a.run - b.run);

function failChecks(data: Measurement, count: number, lines = spread(data.runs)): Measurement {
  for (const line of lines.slice(0, count)) {
    line.replies = [{ content: `${line.key} fails ${CHECK}`, truncated: false }];
    data.scores.find((entry) => entry.key === line.key)!.conversation = conversationHash(line.replies);
  }
  return data;
}

function failCriteria(data: Measurement, count: number): Measurement {
  for (const verdict of data.scores.flatMap((line) => line.verdicts).slice(0, count)) verdict.met = false;
  return data;
}

function lose(data: Measurement, count: number): Measurement {
  for (const line of data.runs.slice(0, count)) Object.assign(line, { failure: "timeout", replies: [] });
  return data;
}

const statements = measurement().scores.flatMap((line) => line.verdicts).length;
const verdict = (data: Measurement) => evaluate(data).verdict;

describe("evaluate", () => {
  it("passes when everything holds, and computes the cost at list price", () => {
    const result = evaluate(measurement());
    expect(result).toMatchObject({ verdict: "passed", reasons: [], codeChecks: { met: 54, of: 54 }, missingRuns: 0, unscoredRuns: 0 });
    expect(result.criteria).toEqual({ met: statements, of: statements });
    expect(result.cost).toEqual({ runs: 0.0702, scoring: 0.3132 });
  });

  it("wants the code checks to hold in 49 of 54 runs", () => {
    expect(verdict(failChecks(measurement(), 5))).toBe("passed");
    expect(evaluate(failChecks(measurement(), 6)).reasons).toEqual(["code checks: 88.9 % (48 of 54), the pass mark is 90 %"]);
  });

  it("wants 85 % of the criteria", () => {
    const allowed = Math.floor(statements * (1 - PASS_MARK.criteria));
    expect(verdict(failCriteria(measurement(), allowed))).toBe("passed");
    expect(evaluate(failCriteria(measurement(), allowed + 1)).reasons[0]).toContain("the pass mark is 85 %");
  });

  it("passes exactly on the mark", () => {
    const data = measurement();
    let left = 300;
    for (const line of data.scores) left -= (line.verdicts = line.verdicts.slice(0, left)).length;
    expect(evaluate(failCriteria(data, 45))).toMatchObject({ verdict: "passed", criteria: { met: 255, of: 300 } });
  });

  it("allows no task in which the same check fails in every run", () => {
    const data = measurement();
    const first = data.runs.filter((line) => line.task === TASKS[0].id);
    expect(verdict(failChecks(data, 2, first))).toBe("passed");
    expect(evaluate(failChecks(data, 3, first)).reasons).toEqual([`the same check fails in every run of ${TASKS[0].id} (${CHECK})`]);
  });

  it("says nothing when more than two runs are missing or not scored", () => {
    expect(verdict(lose(measurement(), 2))).toBe("passed");
    expect(evaluate(lose(measurement(), 3))).toMatchObject({ verdict: "invalid", reasons: ["3 runs are missing, at most 2 may be"], missingRuns: 3 });
    const data = measurement();
    expect(verdict({ ...data, scores: data.scores.slice(2) })).toBe("passed");
    expect(evaluate({ ...data, scores: data.scores.slice(3) })).toMatchObject({ verdict: "invalid", unscoredRuns: 3 });
  });

  it("does not use a scoring of other replies", () => {
    const data = measurement();
    data.scores[0].conversation = "another";
    expect(evaluate(data).unscoredRuns).toBe(1);
  });

  it("counts a repeated run once and pays for both", () => {
    const data = measurement();
    data.runs.unshift({ ...data.runs[0], failure: "timeout", replies: [] });
    expect(evaluate(data)).toMatchObject({ missingRuns: 0, usage: { runs: { calls: 55 } } });
  });

  it("reports how often the scoring model agrees with itself", () => {
    const data = measurement();
    const [first] = data.scores;
    // Before the first one: the order in the file must not decide which scoring counts.
    data.scores.unshift({ ...first, pass: 2, verdicts: first.verdicts.map((entry, index) => ({ ...entry, met: index > 0 })) });
    const of = first.verdicts.length;
    expect(evaluate(data)).toMatchObject({ selfAgreement: { met: of - 1, of }, criteria: { met: statements } });
  });

  it("names no cost when a price or a token count is unknown", () => {
    const data = measurement();
    data.meta.model = "a-local-model";
    data.scores[0].usage = { ...usage, unreported: 1 };
    expect(evaluate(data).cost).toEqual({ runs: null, scoring: null });
  });

  it("allows a drop of five points against a baseline, no more, and only against a comparable one", () => {
    const baseline = evaluate(measurement());
    expect(evaluate(failChecks(measurement(), 2), baseline).verdict).toBe("passed");
    expect(evaluate(failChecks(measurement(), 3), baseline)).toMatchObject({
      verdict: "failed",
      reasons: ["code checks: 94.4 % (51 of 54), the baseline has 100.0 % (54 of 54)"],
    });
    for (const change of [{ model: "x" }, { provider: "x" }, { tasks: "x" }]) {
      const data = measurement();
      expect(() => evaluate({ ...data, meta: { ...data.meta, ...change } }, baseline)).toThrow("baseline");
    }
    for (const change of [{ model: "x" }, { instructions: "x" }]) {
      const data = measurement();
      expect(() => evaluate({ ...data, scoring: { ...data.scoring, ...change } }, baseline)).toThrow("baseline");
    }
    const otherRules = measurement();
    otherRules.meta.rules = "new rules";
    expect(evaluate(otherRules, baseline).verdict).toBe("passed");
  });
});

describe("renderReport", () => {
  it("shows a failure as plainly as a success", () => {
    expect(renderReport(evaluate(measurement()))).toContain("**Passed.**");
    const text = renderReport(evaluate(failCriteria(failChecks(measurement(), 6), 1)));
    expect(text).toContain("**Not passed.**");
    expect(text).toContain("- code checks: 88.9 % (48 of 54), the pass mark is 90 %");
    expect(text).toContain(`- \`letter-en\`, run 1, \`${CHECK}\`: because of this`);
    expect(text).toContain(`- \`letter-en\`, 1 of 3: ${criteriaOf(TASKS[0])[0]}`);
    expect(renderReport(evaluate(lose(measurement(), 3)))).toContain("missing · missing · missing");
  });
});

describe("buildSheet", () => {
  let root: string;
  const folders = () => ["one", "two"].map((name) => path.join(root, name));

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "benchmark-sheet-"));
    folders().forEach((dir, index) => {
      const data = measurement();
      // Two statements not met in every conversation, and none met in the first ones.
      for (const line of data.scores) for (const entry of line.verdicts.slice(0, 2)) entry.met = false;
      failCriteria(data, 20);
      writeJson(dir, FILES.meta, { ...data.meta, model: `hidden-${index}` });
      for (const line of data.runs) appendLine(dir, FILES.runs, line);
      for (const line of data.scores) appendLine(dir, FILES.scores, line);
    });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("takes ten different tasks, five per measurement, three statements each, the same ones every time", () => {
    const { sheet, key } = buildSheet(folders(), (dir) => path.basename(dir));
    expect(new Set(key.map((entry) => entry.run.split("#")[0])).size).toBe(10);
    expect(key.filter((entry) => entry.folder === "one")).toHaveLength(5);
    expect(key.every((entry) => entry.statements.length === 3)).toBe(true);
    const unmet = key.filter((entry) => !entry.run.startsWith("letter-en")).map((entry) => entry.statements.filter((statement) => !statement.met).length);
    expect(new Set(unmet)).toEqual(new Set([1]));
    expect(buildSheet(folders(), (dir) => path.basename(dir)).sheet).toBe(sheet);
  });

  it("shows neither the model nor a verdict", () => {
    const { sheet } = buildSheet(folders(), (dir) => path.basename(dir));
    for (const hidden of ["hidden-", "quote-of-the-model", "glm"]) expect(sheet).not.toContain(hidden);
    expect(sheet.match(/^\| \d+\.\d \| .+ \| \|$/gm)).toHaveLength(30);
  });
});
