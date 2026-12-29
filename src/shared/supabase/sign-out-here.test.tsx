import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claimDrafts, saveDraft } from "@/shared/lib/chat-drafts";
import { signOutEverywhere, signOutHere } from "./sign-out-here";

// Against the real library with an auth server played by `fetch`: what counts is whether the session cookie is gone from the browser,
// and the library reports a failure as a resolved `{ error }`, which a mocked client would only repeat from the test.

const COOKIE = "sb-placeholder-auth-token";
const fetchMock = vi.fn();

function storeSession(expiresInSeconds = 3600) {
  const session = {
    access_token: "header.payload.signature",
    refresh_token: `refresh-${Math.random()}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
    user: { id: "u1" },
  };
  document.cookie = `${COOKIE}=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}; path=/`;
}

const answer = (status: number) => async () => ({
  ok: status < 400,
  status,
  headers: new Headers(),
  json: async () => ({ msg: "x" }),
});
const offline = async () => {
  throw new TypeError("Failed to fetch");
};
const hanging = () => new Promise<never>(() => {});
const logoutScopes = () =>
  fetchMock.mock.calls.map(([url]) => new URL(String(url))).filter((u) => u.pathname.endsWith("/logout")).map((u) => u.searchParams.get("scope"));

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://placeholder.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "placeholder-anon-key");
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  window.localStorage.clear();
  claimDrafts("u1");
  saveDraft("u1", "new", "Entwurf");
  storeSession();
  expect(document.cookie).toContain(COOKIE);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const failures = [
  ["ein Netzwerkfehler", offline],
  ["503", answer(503)],
  ["429", answer(429)],
] as const;

describe("überall abmelden", () => {
  it("sagt es nur, wenn der Server es bestätigt", async () => {
    fetchMock.mockImplementation(answer(204));
    await expect(signOutEverywhere()).resolves.toBe("everywhere");
    expect(logoutScopes()).toEqual(["global"]);
    expect(document.cookie).not.toContain(COOKIE);
    expect(window.localStorage).toHaveLength(0);
  });

  it.each(failures)("%s: dieser Browser ist trotzdem abgemeldet, das Ergebnis sagt es", async (_name, reply) => {
    fetchMock.mockImplementation(reply);
    await expect(signOutEverywhere()).resolves.toBe("here");
    expect(logoutScopes()).toEqual(["global", "local"]);
    expect(document.cookie).not.toContain(COOKIE);
    expect(window.localStorage).toHaveLength(0);
  });

  it("bleibt der Cookie liegen, heisst es gescheitert, und die Entwürfe bleiben", async () => {
    fetchMock.mockImplementation(offline);
    vi.spyOn(document, "cookie", "get").mockReturnValue(`${COOKIE}.0=x; ${COOKIE}.1=y`);
    await expect(signOutEverywhere()).resolves.toBe("failed");
    expect(window.localStorage).toHaveLength(1);
  });

  it("auch eine Bestätigung zählt nicht, solange der Cookie da ist", async () => {
    fetchMock.mockImplementation(answer(204));
    vi.spyOn(document, "cookie", "get").mockReturnValue(`${COOKIE}=x`);
    await expect(signOutEverywhere()).resolves.toBe("failed");
  });
});

describe("nur hier abmelden", () => {
  it("beendet nur diese Sitzung und entfernt die Entwürfe", async () => {
    fetchMock.mockImplementation(answer(204));
    await expect(signOutHere()).resolves.toBe(true);
    expect(logoutScopes()).toEqual(["local"]);
    expect(document.cookie).not.toContain(COOKIE);
    expect(window.localStorage).toHaveLength(0);
  });

  it.each(failures)("%s ändert daran nichts", async (_name, reply) => {
    fetchMock.mockImplementation(reply);
    await expect(signOutHere()).resolves.toBe(true);
    expect(document.cookie).not.toContain(COOKIE);
  });
});

// Last: the refresh that never answers stays open in the library's client, which all tests of this file share.
it("hängt die Verbindung bei abgelaufenem Token, ist dieser Browser nach der Frist abgemeldet", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  storeSession(-60);
  fetchMock.mockImplementation(hanging);
  const result = signOutEverywhere();
  await vi.advanceTimersByTimeAsync(11_000);
  await expect(result).resolves.toBe("here");
  expect(document.cookie).not.toContain(COOKIE);
  expect(window.localStorage).toHaveLength(0);
});
