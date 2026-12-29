import { AsyncLocalStorage } from "node:async_hooks";

// Counts what a run costs and stops it at a fixed number of calls. Every provider path of src/server/llm ends in `globalThis.fetch`,
// so one wrapper there sees all of them, retries included.

/** `unreported`: successful calls whose answer named no token counts, so that a cost built on the rest would be too low. */
export type Usage = { calls: number; input: number; output: number; unreported: number };

/** What was sent besides the messages, as the provider received it. */
export type SentSettings = Record<string, unknown>;

export class CallLimitError extends Error {
  constructor(limit: number) {
    // No word that llm-retry.ts takes for a dropped connection: it would try again.
    super(`The benchmark stopped at its limit of ${limit} calls.`);
    this.name = "CallLimitError";
  }
}

const INPUT_TOKENS = /"(?:prompt_tokens|input_tokens|promptTokenCount)"\s*:\s*(\d+)/g;
const OUTPUT_TOKENS = /"(?:completion_tokens|output_tokens|candidatesTokenCount)"\s*:\s*(\d+)/g;
const SETTINGS = ["max_tokens", "max_completion_tokens", "thinking", "reasoning_effort", "temperature", "top_p"];

function lastNumber(text: string, pattern: RegExp): number | null {
  const last = [...text.matchAll(pattern)].at(-1);
  return last ? Number(last[1]) : null;
}

async function addTokens(copy: Response, usage: Usage): Promise<void> {
  // A stream that breaks off reports nothing; the call itself fails elsewhere.
  const text = await copy.text().catch(() => "");
  const input = lastNumber(text, INPUT_TOKENS);
  const output = lastNumber(text, OUTPUT_TOKENS);
  if (input === null || output === null) usage.unreported += 1;
  usage.input += input ?? 0;
  usage.output += output ?? 0;
}

function settingsOf(body: unknown): SentSettings {
  if (typeof body !== "string") return {};
  try {
    const sent = JSON.parse(body) as Record<string, unknown>;
    return Object.fromEntries(SETTINGS.filter((name) => name in sent).map((name) => [name, sent[name]]));
  } catch {
    return {};
  }
}

export type Meter = {
  /** Runs `work` and returns what its calls used. Several can run side by side. */
  measure<T>(work: () => Promise<T>): Promise<{ value: T; usage: Usage }>;
  settings(): SentSettings;
  /** True as soon as a call was refused. What failed after that says nothing about the model. */
  limitReached(): boolean;
  stop(): void;
};

export function startMeter(maxCalls: number): Meter {
  const original = globalThis.fetch;
  const scope = new AsyncLocalStorage<{ usage: Usage; reading: Promise<void>[] }>();
  let calls = 0;
  let refused = false;
  let sent: SentSettings = {};

  globalThis.fetch = async (input, init) => {
    if (calls >= maxCalls) {
      refused = true;
      throw new CallLimitError(maxCalls);
    }
    calls += 1;
    const current = scope.getStore();
    if (current) current.usage.calls += 1;
    sent = settingsOf(init?.body);
    const response = await original(input, init);
    if (current && response.ok) current.reading.push(addTokens(response.clone(), current.usage));
    return response;
  };

  return {
    async measure(work) {
      const store = { usage: { calls: 0, input: 0, output: 0, unreported: 0 }, reading: [] as Promise<void>[] };
      const value = await scope.run(store, work);
      await Promise.all(store.reading);
      return { value, usage: store.usage };
    },
    settings: () => sent,
    limitReached: () => refused,
    stop() {
      globalThis.fetch = original;
    },
  };
}
