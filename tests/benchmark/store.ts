import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CHAT_SYSTEM_PROMPT } from "@/server/system-prompt";
import type { Reply } from "./checks";
import type { SentSettings, Usage } from "./meter";
import { SHARED_CRITERIA, TASKS } from "./tasks";

// The files of one measurement. Runs and scores are written line by line, so an interrupted command continues where it stopped.

export const FILES = { meta: "meta.json", runs: "runs.jsonl", scoring: "scoring.json", scores: "scores.jsonl", result: "result.json", report: "RESULT.md" };

/** What was measured. `rules` and `tasks` are hashes: a result only speaks for exactly these. */
export type Meta = { date: string; provider: string; model: string; rules: string; tasks: string; settings: SentSettings };
/** Who scored it. `instructions` is the hash of what the second model was told. */
export type Scoring = { date: string; provider: string; model: string; instructions: string; settings: SentSettings };

/** One conversation. `failure` instead of replies: the provider failed, so the run is missing and tried again on the next call. */
export type RunLine = { key: string; task: string; run: number; replies: Reply[]; failure?: string; ms: number; usage: Usage };

export type Verdict = { criterion: number; met: boolean; evidence: string };
/** One scoring of one conversation. `pass` 2 is the repetition that shows how steady the second model is. */
export type ScoreLine = { key: string; pass: 1 | 2; conversation: string; verdicts: Verdict[]; failure?: string; usage: Usage };

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
export const rulesHash = () => sha256(CHAT_SYSTEM_PROMPT);
export const tasksHash = () => sha256(JSON.stringify([SHARED_CRITERIA, TASKS]));
export const conversationHash = (replies: Reply[]) => sha256(JSON.stringify(replies)).slice(0, 16);
export const today = () => new Date().toISOString().slice(0, 10);

/** Same order on every call for the same seed, without a pattern the second model could read. */
export function shuffled<T>(items: readonly T[], seed: string, id: (item: T) => string): T[] {
  return [...items].sort((a, b) => (sha256(`${seed}/${id(a)}`) < sha256(`${seed}/${id(b)}`) ? -1 : 1));
}

export function readJson<T>(dir: string, file: string): T | null {
  const target = path.join(dir, file);
  return existsSync(target) ? (JSON.parse(readFileSync(target, "utf8")) as T) : null;
}

export function writeJson(dir: string, file: string, value: unknown): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, file), `${JSON.stringify(value, null, 2)}\n`);
}

export function readLines<T>(dir: string, file: string): T[] {
  const target = path.join(dir, file);
  if (!existsSync(target)) return [];
  return readFileSync(target, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as T);
}

export function appendLine(dir: string, file: string, line: unknown): void {
  appendFileSync(path.join(dir, file), `${JSON.stringify(line)}\n`);
}

/** The last line per id: a run or a scoring that failed and was repeated counts once. */
export function latest<T>(lines: T[], id: (line: T) => string): T[] {
  return [...new Map(lines.map((line) => [id(line), line])).values()];
}

/** Continues a measurement only when nothing it depends on has changed. */
export function sameOrThrow<T extends object>(found: T | null, wanted: T, fields: (keyof T)[]): void {
  if (!found) return;
  const changed = fields.filter((field) => found[field] !== wanted[field]);
  if (changed.length > 0) throw new Error(`This folder holds a measurement with another ${changed.join(", ")}. Use a new one.`);
}

/** Works through the items with at most `parallel` at once and stops taking new ones as soon as `stopped` says so. */
export async function pool<T>(items: T[], parallel: number, stopped: () => boolean, work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined && !stopped(); item = queue.shift()) await work(item);
  };
  await Promise.all(Array.from({ length: parallel }, worker));
}
