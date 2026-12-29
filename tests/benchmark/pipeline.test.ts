import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeProvider, type Sent } from "./fake-provider";
import { main, report } from "./main";
import { readVerdicts, SCORING_INSTRUCTIONS, scoringRequest } from "./scoring-request";
import { FILES, readJson, readLines, type RunLine, type ScoreLine } from "./store";
import { SHARED_CRITERIA, TASKS } from "./tasks";

// The commands from start to end against a fake provider: what is written, what an interrupted command does, what the scoring
// model gets to see.

const PROMPT = "```\nWrite a letter.\n```";
const TWO = "letter-en,formula-en";
const text = (sent: Sent) => JSON.stringify(sent.body);
const isScoring = (sent: Sent) => text(sent).includes("You check statements");

/** Everything true, for as many statements as the request lists. */
function allTrue(sent: Sent): string {
  const content = (sent.body.messages as { content: string }[]).at(-1)?.content ?? "";
  const numbers = [...content.slice(content.lastIndexOf("Statements:")).matchAll(/^(\d+)\. /gm)].map((match) => Number(match[1]));
  return JSON.stringify({ statements: numbers.map((n) => ({ n, evidence: "seen", true: true })) });
}

let dir: string;
const lines: string[] = [];
const benchmark = (...args: string[]) => main([...args, "--out", dir], (line) => void lines.push(line));
const runs = () => readLines<RunLine>(dir, FILES.runs);
const scores = () => readLines<ScoreLine>(dir, FILES.scores);

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "benchmark-"));
  lines.length = 0;
  for (const name of ["GEMINI_API_KEY", "LLM_BASE_URL", "ZAI_MODEL", "SELF_HOSTED"]) vi.stubEnv(name, "");
  vi.stubEnv("ZAI_API_KEY", "secret-key-of-the-test");
  for (const level of ["log", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("run", () => {
  it("asks every chosen task three times and writes what it depends on", async () => {
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", TWO, "--model", "glm-4.5-air");
    expect(runs().map((line) => line.key).sort()).toEqual(["formula-en#1", "formula-en#2", "formula-en#3", "letter-en#1", "letter-en#2", "letter-en#3"]);
    expect(readJson(dir, FILES.meta)).toMatchObject({ provider: "zai", model: "glm-4.5-air", settings: { max_tokens: expect.any(Number) } });
    expect(readFileSync(path.join(dir, FILES.meta), "utf8")).not.toContain("secret-key-of-the-test");
  });

  it("stops at the limit without a line for what was refused, and goes on where it stopped", async () => {
    const first = fakeProvider(() => PROMPT);
    await expect(benchmark("run", "--tasks", TWO, "--max-calls", "4")).rejects.toThrow("limit of 4 calls");
    expect(first).toHaveLength(4);
    expect(runs().map((line) => line.failure)).toEqual([undefined, undefined, undefined, undefined]);
    const second = fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", TWO);
    expect(second).toHaveLength(2);
    expect(new Set(runs().map((line) => line.key)).size).toBe(6);
  });

  it("records a failed run and tries it again on the next call", async () => {
    fakeProvider(() => ({ status: 401 }));
    await benchmark("run", "--tasks", "letter-en");
    expect(runs().map((line) => Boolean(line.failure))).toEqual([true, true, true]);
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", "letter-en");
    expect(runs()).toHaveLength(6);
    expect(report(dir).tasks[0].runs.map((run) => run.failure)).toEqual([undefined, undefined, undefined]);
  });

  it("does not mix two models in one folder", async () => {
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", "letter-en", "--model", "one");
    await expect(benchmark("run", "--tasks", "letter-en", "--model", "two")).rejects.toThrow("another model");
  });

  it.each([
    [["run", "--tasks", "nothing"], "Unknown task: nothing"],
    [["run", "--max-calls", "0"], "--max-calls has to be"],
    [["run", "--parallel", "x"], "--parallel has to be"],
    [["else"], "Usage:"],
    [["score"], "no finished runs"],
    [["report"], "holds no measurement"],
    [["sheet"], "--from is missing"],
  ])("refuses %o", async (args, message) => {
    await expect(benchmark(...args)).rejects.toThrow(message);
  });
});

describe("score", () => {
  it("shows the scoring model the conversation and the statements, not whose replies they are", async () => {
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", TWO, "--model", "glm-4.5-air");
    const sent = fakeProvider(allTrue);
    await benchmark("score");
    // Six conversations and one of them a second time.
    expect(sent).toHaveLength(7);
    for (const request of sent) {
      expect(isScoring(request)).toBe(true);
      expect(request.body.model).toBe("glm-5.2");
      const said = JSON.stringify(request.body.messages);
      for (const hidden of ["glm", "letter-en", "formula-en", "#1", "#2", "#3", "Z.ai", "benchmark"]) expect(said).not.toContain(hidden);
    }
    expect(scores().every((line) => line.verdicts.every((verdict) => verdict.met))).toBe(true);
  });

  it("asks again for an unusable answer, up to three times, and does not score twice what is scored", async () => {
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", "letter-en");
    let asked = 0;
    fakeProvider((sent) => (++asked === 1 ? "I would say all of them." : allTrue(sent)));
    await benchmark("score");
    expect([asked, scores().filter((line) => line.failure).length]).toEqual([5, 0]);
    const again = fakeProvider(allTrue);
    await benchmark("score");
    expect(again).toHaveLength(0);
  });

  it("leaves a conversation unscored when no answer is usable", async () => {
    fakeProvider(() => PROMPT);
    await benchmark("run", "--tasks", "letter-en");
    const sent = fakeProvider(() => "no");
    await benchmark("score");
    expect(sent).toHaveLength(12);
    expect(scores().every((line) => line.failure === "no usable answer")).toBe(true);
    expect(report(dir).unscoredRuns).toBe(3);
  });
});

describe("the scoring request", () => {
  const task = TASKS[0];
  const reply = { content: PROMPT, truncated: false };

  it("mixes the statements by the seed and keeps each one with its number", () => {
    const { content, order } = scoringRequest(task, [reply], "seed", "marker");
    const all = [...SHARED_CRITERIA, ...task.criteria];
    expect([...order].sort((a, b) => a - b)).toEqual(all.map((_, index) => index));
    order.forEach((criterion, index) => expect(content).toContain(`\n${index + 1}. ${all[criterion]}`));
    const orders = ["a", "b", "c", "d"].map((seed) => scoringRequest(task, [reply], seed).order.join());
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it("carries the scripted answer only when Finn asked first", () => {
    expect(scoringRequest(task, [reply], "s").content).not.toContain(task.answer);
    const two = scoringRequest(task, [{ content: "Who reads it?", truncated: false }, reply], "s").content;
    expect(two.indexOf("Who reads it?")).toBeLessThan(two.indexOf(task.answer));
    expect(two.indexOf(task.answer)).toBeLessThan(two.indexOf(PROMPT));
  });

  it("frames the conversation with a marker nobody can guess", () => {
    const marker = () => /=== CONVERSATION (\w+) ===/.exec(scoringRequest(task, [reply], "s").content)?.[1];
    expect(marker()).not.toBe(marker());
  });

  it("tells the scoring model nothing about models or a comparison", () => {
    for (const word of ["model", "benchmark", "compare", "baseline"]) expect(SCORING_INSTRUCTIONS.toLowerCase()).not.toContain(word);
  });
});

describe("readVerdicts", () => {
  const answer = (...numbers: number[]) => JSON.stringify({ statements: numbers.map((n) => ({ n, evidence: `e${n}`, true: n === 1 })) });

  it("puts the verdicts back into the order of the criteria", () => {
    const expected = [{ criterion: 0, met: false, evidence: "e2" }, { criterion: 1, met: true, evidence: "e1" }];
    expect(readVerdicts(answer(1, 2), [1, 0])).toEqual(expected);
    expect(readVerdicts(`\`\`\`json\n${answer(1, 2)}\n\`\`\``, [1, 0])).toEqual(expected);
  });

  it.each([["", "nothing"], ["{", "half"], [answer(1), "one missing"], [answer(1, 2, 3), "one too many"], [answer(2, 1), "another order"], ['{"statements":[{"n":1},{"n":2}]}', "no verdict"]])(
    "refuses %s (%s)",
    (given) => {
      expect(readVerdicts(given, [1, 0])).toBeNull();
    }
  );
});
