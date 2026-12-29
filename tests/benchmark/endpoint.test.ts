import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { converse } from "./conversation";
import { resolveEndpoint } from "./endpoint";
import { fakeProvider } from "./fake-provider";
import { startMeter } from "./meter";
import { TASKS } from "./tasks";

const PROMPT = "```\nWrite a letter.\n```";
const VARIABLES = [
  ...["ZAI_API_KEY", "ZAI_MODEL", "GEMINI_API_KEY", "GEMINI_MODEL", "ANTHROPIC_API_KEY", "ANTHROPIC_MODEL", "OPENAI_API_KEY"],
  ...["OPENAI_MODEL", "LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL", "SELF_HOSTED", "VERCEL"],
];

beforeEach(() => {
  for (const name of VARIABLES) vi.stubEnv(name, "");
  for (const level of ["log", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Way = { env: Record<string, string>; provider?: string; host: string };

const WAYS: Record<string, Way> = {
  "Z.ai on the server": { env: { ZAI_API_KEY: "k" }, host: "api.z.ai" },
  "Gemini on the server": { env: { GEMINI_API_KEY: "k" }, host: "googleapis.com" },
  "a local endpoint": { env: { SELF_HOSTED: "1", LLM_BASE_URL: "http://localhost:11434/v1" }, host: "localhost:11434" },
  "an own Anthropic key": { env: { ANTHROPIC_API_KEY: "k" }, provider: "anthropic", host: "api.anthropic.com" },
  "an own OpenAI key": { env: { OPENAI_API_KEY: "k" }, provider: "openai", host: "api.openai.com" },
  "an own Gemini key": { env: { GEMINI_API_KEY: "k" }, provider: "gemini", host: "googleapis.com" },
  // An address instead of a name: the check against internal addresses would look a name up.
  "an own compatible endpoint": { env: { LLM_BASE_URL: "https://93.184.216.34/v1", LLM_API_KEY: "k" }, provider: "custom", host: "93.184.216.34" },
};

describe("every endpoint the app supports", () => {
  it.each(Object.entries(WAYS))("%s: right address, right model, calls and tokens counted", async (_, { env, provider, host }) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const sent = fakeProvider(() => PROMPT);
    const endpoint = resolveEndpoint({ provider, model: "chosen-model" });
    const meter = startMeter(5);
    const { value, usage } = await meter.measure(() => converse(TASKS[0], endpoint.override));
    meter.stop();
    expect(value.replies[0].content).toBe(PROMPT);
    expect(sent.map((request) => new URL(request.url).host).join()).toContain(host);
    expect(JSON.stringify(sent[0])).toContain("chosen-model");
    expect(endpoint.model).toBe("chosen-model");
    expect(usage).toEqual({ calls: 1, input: 100, output: 20, unreported: 0 });
  });
});

describe("resolveEndpoint", () => {
  it("uses the model of the environment when none is named", () => {
    vi.stubEnv("ZAI_API_KEY", "k");
    vi.stubEnv("ZAI_MODEL", "from-env");
    expect(resolveEndpoint({})).toEqual({ provider: "zai", model: "from-env" });
  });

  it("refuses a setup in which a second provider could step in", () => {
    vi.stubEnv("ZAI_API_KEY", "k");
    vi.stubEnv("GEMINI_API_KEY", "k");
    expect(() => resolveEndpoint({})).toThrow("failover");
  });

  it.each([
    [{}, "No model is configured"],
    [{ provider: "anthropic", model: "m" }, "ANTHROPIC_API_KEY is not set"],
    [{ provider: "openai" }, "OPENAI_MODEL is not set"],
    [{ provider: "custom", model: "m" }, "LLM_BASE_URL is not set"],
    [{ provider: "other", model: "m" }, 'Unknown provider "other"'],
  ])("says what is missing: %o", (options, message) => {
    expect(() => resolveEndpoint(options)).toThrow(message);
  });
});

describe("startMeter", () => {
  it("refuses calls above the limit, without the retry of a dropped connection", async () => {
    vi.stubEnv("ZAI_API_KEY", "k");
    const sent = fakeProvider(() => PROMPT);
    const meter = startMeter(1);
    await meter.measure(() => converse(TASKS[0]));
    expect(meter.limitReached()).toBe(false);
    await expect(meter.measure(() => converse(TASKS[0]))).rejects.toThrow();
    expect(meter.limitReached()).toBe(true);
    meter.stop();
    expect(sent).toHaveLength(1);
  });

  it("keeps the counts of conversations apart that run side by side, retries included", async () => {
    vi.stubEnv("ZAI_API_KEY", "k");
    let calls = 0;
    fakeProvider(() => (++calls === 1 ? { status: 503 } : PROMPT));
    const meter = startMeter(9);
    const results = await Promise.all([meter.measure(() => converse(TASKS[0])), meter.measure(() => converse(TASKS[1]))]);
    meter.stop();
    expect(results.map((result) => result.usage.calls).sort()).toEqual([1, 2]);
    expect(results.map((result) => result.usage.input)).toEqual([100, 100]);
  });

  it("says when a call named no tokens, and which settings were sent", async () => {
    const plain = async () => new Response("data: [DONE]\n\n");
    vi.stubGlobal("fetch", plain);
    const meter = startMeter(9);
    const body = JSON.stringify({ model: "m", messages: [], max_tokens: 7, temperature: 0.5 });
    const { usage } = await meter.measure(() => fetch("https://example.com", { method: "POST", body }));
    expect(usage.unreported).toBe(1);
    expect(meter.settings()).toEqual({ max_tokens: 7, temperature: 0.5 });
    meter.stop();
    expect(globalThis.fetch).toBe(plain);
  });
});
