import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { ZAI_CONSENT_VERSION } from "@/server/consent";
import { MAX_ATTACHMENT_IMAGE_BYTES } from "@/shared/lib/chat-limits";
import { testImage } from "@tests/support/test-images";

// A private chat (`temporary`) through POST /api/chat: at no exit does a row or a storage object come into being, no text of it
// reaches a log, and limits, consent and free allowance apply as in every chat. The harness records EVERY write, whichever table.

const consented = { zai_consent: { version: ZAI_CONSENT_VERSION, at: "2026-10-17T00:00:00.000Z" } };

const writes: string[] = [];
const reads: string[] = [];
const logged: string[] = [];
const getUser = vi.fn();
const chatCompleteStream = vi.fn();
const llmConfig = vi.fn();
const rateLimit = vi.fn();
const reserveServerKeyCall = vi.fn();
const reserveFreeTrialTurn = vi.fn();
const budgetRelease = vi.fn();
const trialRelease = vi.fn();
const promptDelivered = vi.fn();
const buildPrivateHistory = vi.hoisted(() => vi.fn());
const profile = { data: { plan: "free", is_admin: false, about_me: null as string | null }, error: null };

function recordingClient(who: string) {
  return {
    auth: { getUser },
    rpc: async (name: string) => {
      writes.push(`${who}:rpc:${name}`);
      return { data: 0, error: null };
    },
    from: (table: string) => {
      reads.push(table);
      const result = () => (table === "profiles" ? profile : { data: null, error: null, count: 0 });
      const chain: Record<string, unknown> = {
        maybeSingle: async () => result(),
        single: async () => result(),
        then: (resolve: (v: unknown) => unknown) => resolve(result()),
      };
      for (const method of ["select", "eq", "gte", "is", "in", "order", "limit"]) chain[method] = () => chain;
      for (const method of ["insert", "update", "upsert", "delete"]) {
        chain[method] = () => {
          writes.push(`${who}:${method}:${table}`);
          return chain;
        };
      }
      return chain;
    },
    storage: {
      from: (bucket: string) =>
        new Proxy(
          {},
          {
            get: (_, method) => async () => {
              writes.push(`${who}:storage:${bucket}:${String(method)}`);
              return { data: null, error: null };
            },
          }
        ),
    },
  };
}

vi.mock("@/server/supabase/server", () => ({
  createClient: async () => recordingClient("user"),
  createClientForRequest: async () => recordingClient("user"),
}));
vi.mock("@/server/supabase/admin", () => ({ createAdminClient: () => recordingClient("admin") }));
vi.mock("@/server/security/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/security/rate-limit")>()),
  rateLimit: (...a: unknown[]) => rateLimit(...a),
  rateLimitKey: () => "u:user-1",
  reserveServerKeyCall: (...a: unknown[]) => reserveServerKeyCall(...a),
}));
vi.mock("@/features/chat/lib/model-history", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/chat/lib/model-history")>();
  buildPrivateHistory.mockImplementation(actual.buildPrivateHistory);
  return { ...actual, buildPrivateHistory };
});
vi.mock("@/server/byok", () => ({ getUserOverride: async () => null }));
vi.mock("@/server/free-trial", () => ({
  freePromptsLeft: async () => 2,
  reserveFreeTrialTurn: (...a: unknown[]) => reserveFreeTrialTurn(...a),
}));
vi.mock("@/server/llm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/llm")>()),
  chatCompleteStream: (...a: unknown[]) => chatCompleteStream(...a),
  llmConfig: () => llmConfig(),
}));

const SECRET = "Brief an die Klinik wegen Befund-4711";
const REPLY_SECRET = "Antwort-0815";
const ID = "11111111-1111-4111-8111-111111111111";

type Body = Record<string, unknown>;
const user = (content: string, extra: Body = {}) => ({ role: "user", content, ...extra });
const textFile = (name: string, text: string) => ({
  name,
  mediaType: "text/plain",
  data: Buffer.from(text).toString("base64"),
});

function post(body: Body = {}, signal?: AbortSignal) {
  return POST(
    new Request("https://promptprinter.app/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "pp-locale=de" },
      body: JSON.stringify({ temporary: true, messages: [user(SECRET)], ...body }),
      ...(signal ? { signal } : {}),
    })
  );
}

async function events(res: Response) {
  return (await res.text())
    .split("\n\n")
    .filter(Boolean)
    .map((frame) => ({
      event: /^event: (.*)$/m.exec(frame)?.[1],
      data: JSON.parse(/^data: (.*)$/m.exec(frame)?.[1] ?? "{}") as Record<string, unknown>,
    }));
}

const modelMessages = () =>
  (chatCompleteStream.mock.calls[0][0] as { messages: { role: string; content: string; images?: unknown[] }[] }).messages;

beforeEach(() => {
  vi.clearAllMocks();
  writes.length = 0;
  reads.length = 0;
  logged.length = 0;
  profile.data.about_me = null;
  for (const level of ["log", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(" ")));
  }
  getUser.mockResolvedValue({ data: { user: { id: "user-1", app_metadata: consented } } });
  llmConfig.mockReturnValue({ provider: "zai", model: "glm-4.5-air" });
  rateLimit.mockResolvedValue({ allowed: true, remaining: 1, resetAt: Date.now() + 1000 });
  reserveServerKeyCall.mockResolvedValue({ allowed: true, release: budgetRelease });
  promptDelivered.mockResolvedValue(1);
  reserveFreeTrialTurn.mockResolvedValue({ release: trialRelease, promptDelivered, promptsLeft: async () => 2 });
  chatCompleteStream.mockImplementation(async function* () {
    yield REPLY_SECRET;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Nothing stored, and neither question nor reply in any log line. */
function expectNoTrace() {
  expect(writes).toEqual([]);
  expect(reads.filter((table) => table !== "profiles")).toEqual([]);
  expect(logged.join("\n")).not.toContain("4711");
  expect(logged.join("\n")).not.toContain("0815");
}

describe("privater Chat: nichts wird gespeichert", () => {
  it("normaler Abschluss: Antwort kommt an, meta und done ohne IDs", async () => {
    const got = await events(await post());
    expect(got.map((e) => e.event)).toEqual(["meta", "delta", "done"]);
    expect(got[0].data).toEqual({});
    expect(got[2].data).toEqual({ mode: "generated", freePromptsLeft: 2 });
    expectNoTrace();
  });

  it("Gegenprobe: ohne die Flagge schreibt derselbe Zug", async () => {
    await events(await post({ temporary: false }));
    expect(writes).toContain("user:insert:conversations");
  });

  it("mit Anhang: kein Objekt im Speicher, keine Abfrage des Speicherplatzes", async () => {
    await events(await post({ messages: [user(SECRET, { attachments: [textFile("befund.txt", "Wert-99")] })] }));
    expect(modelMessages()[0].content).toContain("Wert-99");
    expectNoTrace();
    expect(logged.join("\n")).not.toMatch(/Wert-99|befund/);
  });

  it("Abbruch mit Teiltext", async () => {
    const abort = new AbortController();
    chatCompleteStream.mockImplementation(async function* () {
      yield REPLY_SECRET;
      abort.abort();
      throw new DOMException("aborted", "AbortError");
    });
    await (await post({}, abort.signal)).text();
    expect(trialRelease).not.toHaveBeenCalled();
    expectNoTrace();
  });

  it("Abbruch ohne Teiltext: beide Reservierungen gehen zurück", async () => {
    const abort = new AbortController();
    chatCompleteStream.mockImplementation(async function* () {
      abort.abort();
      throw new DOMException("aborted", "AbortError");
      yield "";
    });
    await (await post({}, abort.signal)).text();
    expect(trialRelease).toHaveBeenCalledTimes(1);
    expect(budgetRelease).toHaveBeenCalledTimes(1);
    expectNoTrace();
  });

  it("Anbieterfehler, der die Eingabe zitiert: Reservierungen zurück, im Log nur die Art des Fehlers", async () => {
    chatCompleteStream.mockImplementation(async function* () {
      yield REPLY_SECRET;
      throw new Error(`Z.ai 429: invalid input "${SECRET}"`, { cause: new Error(SECRET) });
    });
    const got = await events(await post());
    expect(got.at(-1)?.event).toBe("error");
    expect(trialRelease).toHaveBeenCalledTimes(1);
    expect(budgetRelease).toHaveBeenCalledTimes(1);
    const line = logged.find((l) => l.includes("chat.turn_failed"));
    expect(line).toContain("rate_limited");
    expectNoTrace();
  });

  it("scheitert das Aufbereiten der Dateien, geht nur der Text ans Modell, und das Log nennt nur die Art", async () => {
    buildPrivateHistory.mockRejectedValueOnce(new Error(`cannot read "${SECRET}"`));
    const got = await events(await post());
    expect(got.at(-1)?.event).toBe("done");
    expect(modelMessages()[0].content).toContain(SECRET);
    expect(logged.some((l) => l.includes("chat.model_history_failed"))).toBe(true);
    expectNoTrace();
  });

  it("die Log-Zeile des Zugs zählt ihn und nennt ihn privat", async () => {
    await events(await post());
    const line = JSON.parse(logged.find((l) => l.includes('"chat.turn"')) ?? "{}") as Record<string, unknown>;
    expect(line).toMatchObject({ temporary: true, persisted: false, turns: 1 });
  });
});

describe("privater Chat: der Verlauf kommt aus der Anfrage", () => {
  it("Anhänge früherer Fragen gehen wieder mit, der letzten auch", async () => {
    const image = testImage("plain.png");
    await events(
      await post({
        messages: [
          user("Erste Frage", { attachments: [textFile("a.txt", "Inhalt-A")] }),
          { role: "assistant", content: "Gern." },
          user("Zweite Frage", { attachments: [{ name: "b.png", mediaType: "image/png", data: image.toString("base64") }] }),
        ],
      })
    );
    const sent = modelMessages();
    expect(sent.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(sent[0].content).toContain("Inhalt-A");
    expect(sent[0].images).toBeUndefined();
    expect(sent[2].images).toHaveLength(1);
    expect(sent[2].content).not.toContain("Inhalt-A");
  });

  it("ein langer Verlauf: die Anhänge bleiben an ihrer Frage, auch wenn vorn abgeschnitten wird", async () => {
    const messages = Array.from({ length: 21 }, (_, i) =>
      i % 2 === 0
        ? user(`Frage ${i}`, { attachments: [textFile(`f${i}.txt`, `Inhalt-${i}-Ende`)] })
        : { role: "assistant", content: `Antwort ${i}` }
    );
    await events(await post({ messages }));
    const sent = modelMessages().filter((m) => m.role === "user");
    expect(sent.length).toBeGreaterThan(3);
    for (const message of sent) {
      const n = /Frage (\d+)/.exec(message.content)?.[1];
      expect(message.content).toContain(`Inhalt-${n}-Ende`);
    }
  });

  it("eine nur genannte Datei wird dem Modell als nicht verfügbar gemeldet", async () => {
    await events(await post({ messages: [user("Frage", { omittedAttachments: ["alt.png", "x.exe"] })] }));
    expect(modelMessages()[0].content).toContain('[Attached image "alt.png" is not available to you in this turn.]');
    expect(modelMessages()[0].content).not.toContain("x.exe");
  });

  it("ein kaputter Anhang einer früheren Frage wird abgelehnt, bevor etwas reserviert ist", async () => {
    const res = await post({
      messages: [
        user("Eins", { attachments: [{ name: "a.png", mediaType: "image/png", data: "AAAA" }] }),
        { role: "assistant", content: "Gern." },
        user("Zwei"),
      ],
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ kind: "attachment", reason: "invalid" });
    expect(reserveFreeTrialTurn).not.toHaveBeenCalled();
  });

  it("die Grenze je Anfrage gilt für alle Anhänge zusammen", async () => {
    const big = { name: "a.png", mediaType: "image/png", data: Buffer.alloc(MAX_ATTACHMENT_IMAGE_BYTES - 1).toString("base64") };
    const res = await post({
      messages: [
        user("Eins", { attachments: [big] }),
        { role: "assistant", content: "Gern." },
        user("Zwei", { attachments: [big] }),
        { role: "assistant", content: "Gern." },
        user("Drei", { attachments: [big] }),
      ],
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ reason: "tooLargeTotal" });
  });

  it("„Über mich“ geht mit", async () => {
    profile.data.about_me = "Ich bin Pflegerin.";
    await events(await post());
    expect((chatCompleteStream.mock.calls[0][0] as { system: string }).system).toContain("Ich bin Pflegerin.");
  });
});

describe("privater Chat: Schranken wie in jedem Chat", () => {
  it.each([
    ["conversationId", { conversationId: ID }],
    ["projectId", { projectId: ID }],
    ["fromPromptId", { fromPromptId: ID }],
    ["replaceMessageId", { replaceMessageId: ID }],
    ["supersededMessageIds", { supersededMessageIds: [ID] }],
    ["inheritAttachmentsFrom", { inheritAttachmentsFrom: ID }],
    ["eine Nachrichten-ID", { messages: [user("Hi", { id: ID })] }],
  ])("zusammen mit %s wird abgelehnt (400), nichts reserviert", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(reserveFreeTrialTurn).not.toHaveBeenCalled();
    expect(chatCompleteStream).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it("zählt für Gratis-Rahmen, Stundengrenze und Tagesbudget", async () => {
    await events(await post());
    expect(reserveFreeTrialTurn).toHaveBeenCalledTimes(1);
    expect(rateLimit).toHaveBeenCalledTimes(1);
    expect(reserveServerKeyCall).toHaveBeenCalledTimes(1);
  });

  it("ein fertiger Prompt zählt als Gratis-Prompt", async () => {
    chatCompleteStream.mockImplementation(async function* () {
      yield "Fertig:\n\n```text\nSchreibe einen Brief.\n```";
    });
    const got = await events(await post());
    expect(promptDelivered).toHaveBeenCalledTimes(1);
    expect(got.at(-1)?.data.freePromptsLeft).toBe(1);
  });

  it("ohne Zustimmung zu Z.ai: 403 wie sonst", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "user-1", app_metadata: {} } } });
    const res = await post();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ kind: "consentRequired" });
    expect(chatCompleteStream).not.toHaveBeenCalled();
  });
});
