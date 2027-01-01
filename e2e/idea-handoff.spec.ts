import type { Page } from "@playwright/test";
import { test, expect, adminClient, pinAppToGerman, signIn } from "./support/fixtures";
import { E2E_ORIGIN } from "./support/env";
import { totpCode } from "./support/totp";

// A text from outside, as the browser extension hands it over (`/chats/new#idea=…`, shared/lib/idea-handoff.ts), against the local
// stack: what the browser really does with the fragment on a redirect, and that no request carries the text.

const IDEA = "C++ & 100 %: <b>Brief</b>\nzweite Zeile";
const LINK = `/chats/new#idea=${encodeURIComponent(IDEA)}`;
const composer = (page: Page) => page.getByLabel("Nachricht an Finn");

/** Every address and body the page sends. */
function recordRequests(page: Page) {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(decodeURIComponent(r.url()) + (r.postData() ?? "")));
  return () => expect(sent.filter((entry) => entry.includes("zweite Zeile"))).toEqual([]);
}

test.describe("Text von aussen in einen neuen Chat", () => {
  test("angemeldet: im Eingabefeld, nicht gesendet, nicht mehr in der Adresse, nach dem Neuladen noch da", async ({
    signedIn: { page, account },
  }) => {
    const expectNothingSent = recordRequests(page);
    await page.goto(LINK);
    await expect(composer(page)).toHaveValue(IDEA);
    await expect(page).toHaveURL(`${E2E_ORIGIN}/chats/new`);
    await page.reload();
    await expect(composer(page)).toHaveValue(IDEA);
    await expect(page).toHaveURL(`${E2E_ORIGIN}/chats/new`);
    expectNothingSent();
    const { count } = await adminClient()
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("user_id", account.id);
    expect(count).toBe(0);
  });

  test("abgemeldet: nach Passwort und zweitem Faktor noch da", async ({ signedIn: { page, account }, browser }) => {
    const started = await page.request.post("/api/auth/mfa", { data: { action: "enroll" } });
    const { factorId, secret } = await started.json();
    const activated = await page.request.post("/api/auth/mfa", { data: { action: "activate", factorId, code: totpCode(secret) } });
    expect(activated.status(), await activated.text()).toBe(200);
    const { recoveryCodes } = await activated.json();

    const context = await browser.newContext({ baseURL: E2E_ORIGIN });
    try {
      await pinAppToGerman(context);
      const fresh = await context.newPage();
      const expectNothingSent = recordRequests(fresh);
      await fresh.goto(LINK);
      await expect(fresh).toHaveURL(`${E2E_ORIGIN}/login?next=%2Fchats%2Fnew`);
      await fresh.locator("#login-email").fill(account.email);
      await fresh.locator("#login-password").fill(account.password);
      await fresh.getByRole("button", { name: "Sign in" }).click();
      await expect(fresh).toHaveURL(/\/login\/second-factor\?next=%2Fchats%2Fnew$/, { timeout: 30_000 });
      // A recovery code, not a code of the app: that one was just used and counts only once.
      const res = await fresh.request.post("/api/auth/mfa", { data: { action: "recover", recoveryCode: recoveryCodes[0] } });
      expect(res.status(), await res.text()).toBe(200);
      // As after coming back from Google: a full page load, only the tab's storage is left.
      await fresh.goto("/chats/new");
      await expect(composer(fresh)).toHaveValue(IDEA);
      expect(await fresh.evaluate(() => window.sessionStorage.getItem("pp-idea"))).toBeNull();
      expectNothingSent();
    } finally {
      await context.close();
    }
  });

  test("auf den zweiten Faktor umgeleitet: das Fragment kommt mit", async ({ signedIn: { page, account }, browser }) => {
    const started = await page.request.post("/api/auth/mfa", { data: { action: "enroll" } });
    const { factorId, secret } = await started.json();
    await page.request.post("/api/auth/mfa", { data: { action: "activate", factorId, code: totpCode(secret) } });
    const context = await browser.newContext({ baseURL: E2E_ORIGIN });
    try {
      const fresh = await context.newPage();
      await signIn(fresh, account);
      await fresh.goto(LINK);
      await expect(fresh).toHaveURL(`${E2E_ORIGIN}/login/second-factor?next=%2Fchats%2Fnew`);
      expect(await fresh.evaluate(() => window.sessionStorage.getItem("pp-idea"))).toContain("zweite Zeile");
    } finally {
      await context.close();
    }
  });
});
