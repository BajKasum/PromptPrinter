import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import { ZAI_CONSENT_VERSION } from "@/server/consent";
import { converse } from "./conversation";
import { fakeProvider } from "./fake-provider";
import { TASKS, type BenchmarkTask } from "./tasks";

// The benchmark only says something about Finn when it asks the model what the chat asks it. So every task goes through
// POST /api/chat and through converse(), and the bodies that reach the provider have to be the same.

const user = { id: "user-1", app_metadata: { zai_consent: { version: ZAI_CONSENT_VERSION, at: "2026-10-17T00:00:00.000Z" } } };

vi.mock("@/server/supabase/server", () => {
  const row = { data: { plan: "free", is_admin: false, about_me: null }, error: null, count: 0 };
  const chain: Record<string, unknown> = { maybeSingle: async () => row, single: async () => row, then: (done: (value: unknown) => unknown) => done(row) };
  for (const method of ["select", "eq", "gte", "is", "in", "order", "limit"]) chain[method] = () => chain;
  const client = { auth: { getUser: async () => ({ data: { user } }) }, from: () => chain, rpc: async () => ({ data: 0, error: null }) };
  return { createClient: async () => client, createClientForRequest: async () => client };
});
vi.mock("@/server/security/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/security/rate-limit")>()),
  rateLimit: async () => ({ allowed: true, remaining: 1, resetAt: Date.now() + 1000 }),
  reserveServerKeyCall: async () => ({ allowed: true, release: async () => {} }),
}));
vi.mock("@/server/byok", () => ({ getUserOverride: async () => null }));
vi.mock("@/server/free-trial", () => ({
  freePromptsLeft: async () => 2,
  reserveFreeTrialTurn: async () => ({ release: async () => {}, promptDelivered: async () => 1, promptsLeft: async () => 2 }),
}));

const QUESTION = "Who reads it?";
const PROMPT = "Here you go:\n\n```\nWrite a letter.\n```";

async function askChat(messages: { role: string; content: string }[]): Promise<void> {
  const response = await POST(
    new Request("https://promptprinter.app/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ temporary: true, messages }),
    })
  );
  expect(await response.text()).toContain("event: done");
}

async function sentByChat(task: BenchmarkTask) {
  const sent = fakeProvider(() => PROMPT);
  await askChat(task.messages);
  await askChat([...task.messages, { role: "assistant", content: QUESTION }, { role: "user", content: task.answer }]);
  return sent;
}

beforeEach(() => {
  vi.stubEnv("ZAI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("LLM_BASE_URL", "");
  for (const level of ["log", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("converse", () => {
  it.each(TASKS.map((task) => [task.id, task] as const))("sends the provider what the chat sends it: %s", async (_, task) => {
    const chat = await sentByChat(task);
    const replies = [QUESTION, PROMPT];
    const benchmark = fakeProvider(() => replies.shift() ?? "");
    await converse(task);
    expect(chat).toHaveLength(2);
    expect(benchmark).toEqual(chat);
  });

  it("answers once, and only when the first reply carries no prompt", async () => {
    const asked = fakeProvider(() => QUESTION);
    expect((await converse(TASKS[0])).replies.map((reply) => reply.content)).toEqual([QUESTION, QUESTION]);
    expect(asked).toHaveLength(2);

    const prompted = fakeProvider(() => PROMPT);
    expect((await converse(TASKS[0])).replies).toEqual([{ content: PROMPT, truncated: false }]);
    expect(prompted).toHaveLength(1);
  });
});
