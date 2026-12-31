import { beforeEach, describe, expect, it, vi } from "vitest";

// Every request carries the cookie pp-locale=en.

const getUser = vi.fn();
vi.mock("@/server/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
const reserveModelCall = vi.fn();
vi.mock("@/server/model-call", () => ({ reserveModelCall: (...a: unknown[]) => reserveModelCall(...a) }));
const chatCompleteStream = vi.fn();
vi.mock("@/server/llm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/llm")>();
  return { ...actual, chatCompleteStream: (...a: unknown[]) => chatCompleteStream(...a), llmConfig: () => ({ provider: "zai", model: "glm-4.5-air" }) };
});
const rateLimitKey = vi.fn((..._a: unknown[]) => "k");
vi.mock("@/server/security/rate-limit", () => ({ rateLimit: vi.fn(), rateLimitKey: (...a: unknown[]) => rateLimitKey(...a) }));

const { POST } = await import("./route");
const { TRANSLATE_MAX_OUTPUT_TOKENS, TRANSLATE_MAX_PROMPT_CHARS } = await import("@/shared/lib/translate-prompt");
const { deliveredPromptHash } = await import("@/server/free-trial");
const { en } = await import("@/shared/i18n/messages/en");

const req = (body: unknown, signal?: AbortSignal) =>
  new Request("https://promptprinter.app/api/translate", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "pp-locale=en" },
    body: JSON.stringify(body),
    signal,
  });

const release = vi.fn();
type StreamOptions = { onTruncated?: () => void };
const answer = (text: string, truncated = false) =>
  chatCompleteStream.mockImplementation(async function* (opts: StreamOptions) {
    yield text;
    if (truncated) opts.onTruncated?.();
  });
const detailOf = async (res: Response) => ((await res.json()) as { detail: string }).detail;

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1", app_metadata: { a: 1 } } } });
  reserveModelCall.mockResolvedValue({ override: null, plan: "free", isAdmin: true, freeTrial: null, releaseReservations: release });
  answer("Schreib an ⟦1⟧.");
});

const BODY = { prompt: "Write to [name].", language: "de" };

describe("POST /api/translate", () => {
  it("returns only the translated text, placeholders word for word", async () => {
    const res = await POST(req(BODY));

    expect(res.status).toBe(200);
    expect(res.headers.get("x-ai-generated")).toBe("true");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ translation: "Schreib an [name]." });
    const call = chatCompleteStream.mock.calls[0][0];
    expect(call.system).toContain("Translate it into German");
    expect(call.messages).toEqual([{ role: "user", content: "<prompt>\nWrite to ⟦1: name⟧.\n</prompt>" }]);
    expect(call.maxOutputTokens).toBe(TRANSLATE_MAX_OUTPUT_TOKENS);
    expect(release).not.toHaveBeenCalled();
  });

  it("goes through the cost chain with the account's consent, an hourly limit of its own and the hash of the prompt", async () => {
    await POST(req(BODY));

    const opts = reserveModelCall.mock.calls[0][0];
    expect(opts).toMatchObject({ userId: "u1", appMetadata: { a: 1 }, stubOutsideProduction: false });
    expect(opts.freeTrial.translationOf.promptHash).toBe(deliveredPromptHash(BODY.prompt));
    expect(opts.freeTrial.testRunOf).toBeUndefined();
    opts.checkHourlyLimit();
    expect(rateLimitKey).toHaveBeenCalledWith(expect.anything(), "translate", "u1");
  });

  it("passes on a refusal of the cost chain and calls no model", async () => {
    reserveModelCall.mockResolvedValue(new Response("{}", { status: 403 }));
    expect((await POST(req(BODY))).status).toBe(403);
    expect(chatCompleteStream).not.toHaveBeenCalled();
  });

  it("needs a session", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await POST(req(BODY))).status).toBe(401);
    expect(reserveModelCall).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown language", { ...BODY, language: "tlh" }, en.api.unreadableReload],
    ["an empty prompt", { ...BODY, prompt: "  " }, en.api.unreadableReload],
    ["a prompt that is too long", { ...BODY, prompt: "x".repeat(TRANSLATE_MAX_PROMPT_CHARS + 1) }, en.api.translateTooLong],
  ])("rejects %s before any reservation", async (_name, body, detail) => {
    const res = await POST(req(body));
    expect(res.status).toBe(400);
    expect(await detailOf(res)).toBe(detail);
    expect(reserveModelCall).not.toHaveBeenCalled();
  });

  it("returns a prompt without any text as it is, without a call", async () => {
    const prompt = "```\ncode\n```";
    expect(await (await POST(req({ prompt, language: "en" }))).json()).toEqual({ translation: prompt });
    expect(reserveModelCall).not.toHaveBeenCalled();
  });

  it("never shows a truncated answer, even if every mark is there, and keeps the paid reservation", async () => {
    answer("Schreib an ⟦1⟧.", true);
    const res = await POST(req(BODY));
    expect(res.status).toBe(502);
    expect(await detailOf(res)).toBe(en.api.translateTruncated);
    expect(release).not.toHaveBeenCalled();
  });

  it("never shows a translation with a lost placeholder", async () => {
    answer("Schreib an den Vermieter.");
    const res = await POST(req(BODY));
    expect(res.status).toBe(502);
    expect(await detailOf(res)).toBe(en.api.translateUnfaithful);
  });

  it("gives the reservations back if the provider fails, and neither answer nor log quotes it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    chatCompleteStream.mockImplementation(async function* () {
      throw new Error('invalid request: "Write to the clinic"');
    });
    const res = await POST(req(BODY));
    const lines = JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(res.status).toBe(502);
    expect(release).toHaveBeenCalledTimes(1);
    expect(await detailOf(res)).not.toContain("clinic");
    expect(lines).toContain("translate.failed");
    expect(lines).not.toContain("clinic");
  });

  it("counts an empty answer as failed", async () => {
    answer("  ");
    expect((await POST(req(BODY))).status).toBe(502);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["keeps the reservations once text came", ["Schreib "], 0],
    ["gives them back before the first word", [], 1],
  ])("if the browser aborts, it %s", async (_name, chunks, released) => {
    const controller = new AbortController();
    chatCompleteStream.mockImplementation(async function* () {
      yield* chunks;
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    });
    expect((await POST(req(BODY, controller.signal))).status).toBe(499);
    expect(release).toHaveBeenCalledTimes(released);
  });
});
