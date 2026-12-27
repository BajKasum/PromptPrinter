import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountMenu } from "@/shell/components/account-menu";
import { MobileNav } from "@/shell/components/mobile-nav";
import { claimDrafts, saveDraft } from "@/shared/lib/chat-drafts";

// Signing out through the two menus, each through its own button: the unsent drafts are gone before the sign-in page appears.

const push = vi.fn();
const refresh = vi.fn();
const signOut = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/chats", useRouter: () => ({ push, refresh }) }));
vi.mock("@/shared/supabase/client", () => ({ createClient: () => ({ auth: { signOut } }) }));
vi.mock("@/features/projects/components/new-project", () => ({ NewProjectButton: () => null }));

beforeEach(() => {
  window.localStorage.clear();
  claimDrafts("u1");
  saveDraft("u1", "new", "Entwurf");
  for (const m of [push, refresh, signOut]) m.mockReset();
  signOut.mockResolvedValue({ error: null });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

const menus = [
  ["Kontomenü", /Kontomenü$/, () => <AccountMenu collapsed={false} email="finn@example.com" isAdmin={false} />],
  ["Handy-Menü", "Menü öffnen", () => <MobileNav chats={[]} projects={[]} />],
] as const;

describe.each(menus)("Abmelden im %s", (_name, opener, menu) => {
  async function clickSignOut() {
    const user = userEvent.setup();
    render(menu());
    await user.click(screen.getByRole("button", { name: opener }));
    await user.click(await screen.findByRole("button", { name: "Abmelden" }));
  }

  it("entfernt die ungesendeten Entwürfe und führt zur Anmeldung", async () => {
    let atNavigation = -1;
    push.mockImplementation(() => void (atNavigation = window.localStorage.length));
    await clickSignOut();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
    expect(atNavigation).toBe(0);
    expect(refresh).toHaveBeenCalled();
  });

  it("lässt sie stehen, wenn das Abmelden scheitert: man ist noch angemeldet", async () => {
    signOut.mockRejectedValue(new Error("offline"));
    await clickSignOut();
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(push).not.toHaveBeenCalled();
    expect(window.localStorage).toHaveLength(1);
  });
});
