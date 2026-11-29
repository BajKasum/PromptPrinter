import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const verifyOtp = vi.fn();
const exchangeCodeForSession = vi.fn();

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { verifyOtp, exchangeCodeForSession },
  })),
}));

function req(query: string) {
  return new Request(`https://promptprinter.app/auth/callback${query}`);
}

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://promptprinter.app");
    verifyOtp.mockReset();
    exchangeCodeForSession.mockReset();
  });

  it("redirects to next on a successful token_hash verification", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await GET(req("?token_hash=abc&type=signup&next=/projects/42"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://promptprinter.app/projects/42");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "signup", token_hash: "abc" });
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it.each(["recovery", "signup", "invite"])("löst einen Mail-Link der Art %s ein", async (type) => {
    verifyOtp.mockResolvedValue({ error: null });
    await GET(req(`?token_hash=abc&type=${type}`));
    expect(verifyOtp).toHaveBeenCalledWith({ type, token_hash: "abc" });
  });

  // #376: Der Reset-Link führt immer auf "Neues Passwort", wo steht, für welches Konto: ein untergeschobener Link
  // wählt seine Landeseite nicht selbst.
  it.each(["", "&next=/chats/new", "&next=/projects/42"])(
    "führt einen Reset-Link immer auf das neue Passwort (%s)",
    async (query) => {
      verifyOtp.mockResolvedValue({ error: null });
      const res = await GET(req(`?token_hash=abc&type=recovery${query}`));
      expect(res.headers.get("location")).toBe("https://promptprinter.app/reset-password/update");
    }
  );

  // #376: Ein zweites Token vor dem echten (aus redirect_to in die Mail gebracht) darf nie eingelöst werden.
  it.each([
    "?token_hash=fremd&type=recovery&next=/chats/new&token_hash=echt&type=recovery",
    "?token_hash=fremd&type=recovery&token_hash=echt",
    "?token_hash=abc&type=recovery&type=signup",
    "?token_hash=fremd&token_hash=echt&code=xyz",
  ])("weist einen Link mit doppeltem token_hash oder type ab: %s", async (query) => {
    const res = await GET(req(query));
    expect(res.headers.get("location")).toBe("https://promptprinter.app/login?error=auth_callback_failed");
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  // `email_change` gehört dazu, weil die App keinen E-Mail-Wechsel anbietet.
  it.each(["magiclink", "email", "sms", "RECOVERY", "email_change"])("löst die Art %s nicht ein", async (type) => {
    const res = await GET(req(`?token_hash=abc&type=${type}`));
    expect(res.headers.get("location")).toBe("https://promptprinter.app/login?error=auth_callback_failed");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("redirects to next on a successful PKCE code exchange", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await GET(req("?code=xyz&next=/chats/new"));
    expect(res.headers.get("location")).toBe("https://promptprinter.app/chats/new");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("xyz");
  });

  it("defaults to /chats/new when no next param is given", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await GET(req("?token_hash=abc&type=signup"));
    expect(res.headers.get("location")).toBe("https://promptprinter.app/chats/new");
  });

  it("falls back to /chats/new for a next value that isn't an in-app path", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await GET(req("?token_hash=abc&type=signup&next=https://evil.example/steal"));
    expect(res.headers.get("location")).toBe("https://promptprinter.app/chats/new");
  });

  it("never redirects off-origin even for a protocol-relative next value", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await GET(req("?token_hash=abc&type=signup&next=//evil.example"));
    const location = res.headers.get("location")!;
    expect(new URL(location).host).toBe("promptprinter.app");
    // Dieselbe Pruefung wie im Login-Formular (safeNextPath, #142): ein "//host" wird abgelehnt,
    // nicht bloss durch siteUrl() auf der eigenen Domain gehalten.
    expect(location).toBe("https://promptprinter.app/chats/new");
  });

  it("redirects to the login error page when verifyOtp fails", async () => {
    verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const res = await GET(req("?token_hash=abc&type=recovery"));
    expect(res.headers.get("location")).toBe(
      "https://promptprinter.app/login?error=auth_callback_failed"
    );
  });

  it("redirects to the login error page when the code exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { message: "invalid" } });
    const res = await GET(req("?code=bad"));
    expect(res.headers.get("location")).toBe(
      "https://promptprinter.app/login?error=auth_callback_failed"
    );
  });

  it("redirects to the login error page when neither token_hash nor code is present", async () => {
    const res = await GET(req(""));
    expect(res.headers.get("location")).toBe(
      "https://promptprinter.app/login?error=auth_callback_failed"
    );
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  // M-8 (Audit 06.09.2026): ein OAuth-Fehlschlag (Google/GitHub) traegt
  // `error`/`error_description` statt eines `code` — vorher fiel das in
  // denselben Zweig wie ein abgelaufener Mail-Link, mit einer Meldung, die
  // mit einem abgebrochenen Google-Login nichts zu tun hat.
  describe("OAuth-Fehlschlag (M-8)", () => {
    it("erkennt einen selbst abgebrochenen Login als eigenen Fall", async () => {
      const res = await GET(
        req("?error=access_denied&error_description=User+denied+access")
      );
      expect(res.headers.get("location")).toBe(
        "https://promptprinter.app/login?error=oauth_cancelled"
      );
      expect(verifyOtp).not.toHaveBeenCalled();
      expect(exchangeCodeForSession).not.toHaveBeenCalled();
    });

    it("behandelt jeden anderen OAuth-Fehler als eigenen, generischen Fall", async () => {
      const res = await GET(req("?error=server_error"));
      expect(res.headers.get("location")).toBe(
        "https://promptprinter.app/login?error=oauth_failed"
      );
    });

    it("prueft den OAuth-Fehler, bevor ein code ueberhaupt versucht wird", async () => {
      // Ein `code` koennte theoretisch trotzdem mitkommen — der Fehler-
      // Parameter hat Vorrang, ein zusaetzlicher Versuch waere sinnlos.
      const res = await GET(req("?error=access_denied&code=xyz"));
      expect(res.headers.get("location")).toBe(
        "https://promptprinter.app/login?error=oauth_cancelled"
      );
      expect(exchangeCodeForSession).not.toHaveBeenCalled();
    });
  });
});
