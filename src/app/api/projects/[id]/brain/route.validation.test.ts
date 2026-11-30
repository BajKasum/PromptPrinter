import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Vertrag der Eingabeprüfung: was ein Aufrufer von POST /api/projects/[id]/brain für jede Eingabe zurückbekommt,
// Statuscode und die GANZE Antwort, damit ein Wechsel der zod-Version keine Antwort still verändert. Die Fälle
// stehen in route.validation.cases.json (neu aufnehmen: `RECORD_VALIDATION=1 npx vitest run <diese Datei>`, danach
// den Diff lesen). Eine gültige Eingabe kommt bis zur Eigentümerprüfung
// und endet dort mit 404 (das Projekt gehört niemandem): so bleibt der Vertrag auf die Grenze der Prüfung
// beschränkt, ohne Modellaufruf, Reservierung oder Speicher. Ein Fall mit `id` setzt die Kennung aus der Adresse,
// sonst ist sie eine gültige UUID.

const CASES_FILE = fileURLToPath(new URL("./route.validation.cases.json", import.meta.url));
type Case = { name: string; id?: string; body: unknown; raw?: string; status?: number; response?: unknown };
const recorded: Case[] = JSON.parse(readFileSync(CASES_FILE, "utf8"));
const PROJECT_ID = "6b0c3c58-2f0e-4d43-9d8a-2a6f2f1d7e10";

const getUser = vi.fn();
const tableResults: Record<string, { data?: unknown; error?: unknown }> = {};

// Wie Postgres: die Spalte id ist eine uuid und lehnt jeden anderen Text mit einem Fehler ab.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_REJECTED = { data: null, error: { code: "22P02", message: "invalid input syntax for type uuid" } };

function builder(table: string) {
  let rejected = false;
  const result = () => (rejected ? UUID_REJECTED : (tableResults[table] ?? { data: null, error: null }));
  const chain: Record<string, unknown> = {
    maybeSingle: async () => result(),
    single: async () => result(),
    then: (resolve: (v: unknown) => unknown) => resolve(result()),
  };
  for (const m of ["select", "order", "limit"]) chain[m] = () => chain;
  chain.eq = (column: string, value: unknown) => {
    if (column === "id" && !UUID.test(String(value))) rejected = true;
    return chain;
  };
  return chain;
}

vi.mock("@/server/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser }, from: (t: string) => builder(t) }),
}));
vi.mock("@/server/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => builder("admin") }),
}));
vi.mock("@/server/security/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/security/rate-limit")>();
  return { ...actual, rateLimit: vi.fn(), rateLimitKey: () => "u:user-1", reserveServerKeyCall: vi.fn() };
});
vi.mock("@/server/byok", () => ({ getUserOverride: vi.fn() }));
vi.mock("@/server/llm", () => ({ llmConfig: () => null }));
vi.mock("@/features/projects/lib/brain-sources", () => ({ collectBrainSources: vi.fn() }));
vi.mock("@/server/brain/analyze", async () => {
  const actual = await vi.importActual<typeof import("@/server/brain/analyze")>("@/server/brain/analyze");
  return { ...actual, analyzeProjectBrain: vi.fn() };
});

import { POST } from "./route";

// Die erwarteten Texte sind die deutschen: jede Anfrage trägt den Cookie pp-locale=de, ohne ihn antwortet die API englisch.

const paramsOf = (c: Case) => ({ params: Promise.resolve({ id: c.id ?? PROJECT_ID }) });

function request(c: Case) {
  return new Request(`https://promptprinter.app/api/projects/${c.id ?? PROJECT_ID}/brain`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "pp-locale=de" },
    body: c.raw !== undefined ? c.raw : JSON.stringify(c.body),
  });
}

function reset() {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
  tableResults.projects = { data: null, error: null }; // gehört niemandem: 404 nach der Eingabeprüfung
}
beforeEach(reset);

describe("POST /api/projects/[id]/brain: Antworten auf Eingaben (Vertrag)", () => {
  if (process.env.RECORD_VALIDATION === "1") {
    it("nimmt die Antworten auf", async () => {
      const out: Case[] = [];
      for (const c of recorded) {
        reset();
        const res = await POST(request(c), paramsOf(c));
        out.push({
          name: c.name,
          ...(c.id !== undefined ? { id: c.id } : {}),
          body: c.body,
          ...(c.raw !== undefined ? { raw: c.raw } : {}),
          status: res.status,
          response: await res.json(),
        });
      }
      writeFileSync(CASES_FILE, JSON.stringify(out, null, 2) + "\n");
    });
    return;
  }

  for (const c of recorded) {
    it(c.name, async () => {
      const res = await POST(request(c), paramsOf(c));
      expect(res.status).toBe(c.status);
      expect(await res.json()).toEqual(c.response);
    });
  }

  it("hat Fälle (der Vertrag ist nicht leer)", () => {
    expect(recorded.length).toBeGreaterThanOrEqual(15);
  });
});
