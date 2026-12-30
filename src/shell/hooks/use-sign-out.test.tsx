import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountMenu } from "@/shell/components/account-menu";
import { MobileNav } from "@/shell/components/mobile-nav";
import { claimDrafts, saveDraft } from "@/shared/lib/chat-drafts";
import { de } from "@/shared/i18n/messages/de";
import { ToastContext } from "@/shared/ui/toast-context";

// Signing out through the two menus, each through its own button: the unsent drafts are gone before the sign-in page appears.

const push = vi.fn();
const refresh = vi.fn();
const signOut = vi.fn();
const toast = vi.fn();
const originalLocation = window.location;
vi.mock("next/navigation", () => ({ usePathname: () => "/chats", useRouter: () => ({ push, refresh }) }));
vi.mock("@/shared/supabase/client", () => ({ createClient: () => ({ auth: { signOut } }) }));
vi.mock("@/features/projects/components/new-project", () => ({ NewProjectButton: () => null }));

beforeEach(() => {
  window.localStorage.clear();
  claimDrafts("u1");
  saveDraft("u1", "new", "Entwurf");
  for (const m of [push, refresh, signOut, toast]) m.mockReset();
  signOut.mockResolvedValue({ error: null });
  Object.defineProperty(window, "location", { configurable: true, writable: true, value: { href: "http://localhost:3000/chats" } });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(window, "location", { configurable: true, writable: true, value: originalLocation });
});

const menus = [
  ["Kontomenü", /Kontomenü$/, () => <AccountMenu collapsed={false} email="finn@example.com" isAdmin={false} />],
  ["Handy-Menü", "Menü öffnen", () => <MobileNav chats={[]} projects={[]} />],
] as const;

describe.each(menus)("Abmelden im %s", (_name, opener, menu) => {
  async function clickSignOut() {
    const user = userEvent.setup();
    render(<ToastContext.Provider value={{ toast }}>{menu()}</ToastContext.Provider>);
    await user.click(screen.getByRole("button", { name: opener }));
    await user.click(await screen.findByRole("button", { name: "Abmelden" }));
  }

  it("entfernt die ungesendeten Entwürfe und führt zur Anmeldung", async () => {
    const loaded: { href: string; drafts: number }[] = [];
    Object.defineProperty(window.location, "href", {
      get: () => "http://localhost:3000/chats",
      set: (href: string) => void loaded.push({ href, drafts: window.localStorage.length }),
    });
    await clickSignOut();
    await waitFor(() => expect(loaded).toEqual([{ href: "/login", drafts: 0 }]));
    // A soft change first would load the page twice: its policy differs from the app's.
    expect(push).not.toHaveBeenCalled();
  });

  // As the library reports it: resolved with `{ error }`, not thrown.
  it.each([
    ["Netzwerkfehler", { name: "AuthRetryableFetchError", status: 0 }],
    ["503", { name: "AuthRetryableFetchError", status: 503 }],
    ["429", { name: "AuthApiError", status: 429 }],
  ])("%s: meldet diesen Browser ab und sagt, dass andere Geräte noch angemeldet sein können", async (_error, error) => {
    signOut.mockResolvedValue({ error });
    await clickSignOut();
    const notice = await screen.findByRole("dialog", { name: de.signOut.onlyHere.title });
    expect(notice).toHaveTextContent(de.signOut.onlyHere.body);
    expect(signOut.mock.calls).toEqual([[{ scope: "global" }], [{ scope: "local" }]]);
    expect(window.localStorage).toHaveLength(0);
    // The page changes only once the notice was seen.
    expect(push).not.toHaveBeenCalled();
    expect(window.location.href).toBe("http://localhost:3000/chats");
    await userEvent.setup().click(within(notice).getByRole("button", { name: de.signOut.onlyHere.action }));
    expect(window.location.href).toBe("/login");
  });

  it("bleibt die Sitzung im Browser, sagt er es und lässt die Entwürfe stehen", async () => {
    signOut.mockResolvedValue({ error: { status: 503 } });
    vi.spyOn(document, "cookie", "get").mockReturnValue("sb-x-auth-token=x");
    await clickSignOut();
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ ...de.signOut.failed, variant: "error" }));
    expect(push).not.toHaveBeenCalled();
    expect(window.location.href).toBe("http://localhost:3000/chats");
    expect(window.localStorage).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Abmelden" })).toBeEnabled();
  });
});
