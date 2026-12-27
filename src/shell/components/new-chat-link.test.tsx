import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import { onNewChat } from "@/shared/lib/new-chat-signal";
import { MobileNav } from "./mobile-nav";
import { NewChatLink } from "./new-chat-link";
import { Rail } from "./sidebar-rail";
import { Sidebar } from "./sidebar";

// The link "New chat" with Next's real <Link>: a private chat stands on the same address and learns of the click only this way (#560).

vi.mock("next/navigation", () => ({ usePathname: () => "/chats/new", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/shell/components/account-menu", () => ({ AccountMenu: () => null }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const push = vi.fn(async () => true);
const router = { push, prefetch: async () => {} } as unknown as ComponentProps<typeof RouterContext.Provider>["value"];
const heard = vi.fn();
let stop = () => {};

beforeEach(() => {
  push.mockClear();
  heard.mockClear();
  stop = onNewChat(heard);
});
afterEach(() => stop());

const account = { email: "anna@example.test", isAdmin: false, displayName: "Anna" };
const show = (ui: React.ReactNode) => render(<RouterContext.Provider value={router}>{ui}</RouterContext.Provider>);

describe("NewChatLink", () => {
  it("meldet den Klick und führt auf die Seite", () => {
    show(<NewChatLink>Neuer Chat</NewChatLink>);
    fireEvent.click(screen.getByRole("link"));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/chats/new", expect.anything());
  });

  it("meldet nichts, wenn der Klick einen neuen Tab öffnet: der private Chat bleibt stehen", () => {
    show(<NewChatLink>Neuer Chat</NewChatLink>);
    fireEvent.click(screen.getByRole("link"), { ctrlKey: true });
    fireEvent.click(screen.getByRole("link"), { metaKey: true });
    expect(heard).not.toHaveBeenCalled();
  });

  it.each([
    ["Sidebar", <Sidebar key="s" initialCollapsed={false} initialWidth={260} chats={[]} projects={[]} {...account} />],
    ["Leiste", <Rail key="r" pathname="/chats/new" {...account} />],
    ["Handy-Menü", <MobileNav key="m" chats={[]} projects={[]} />],
  ])("steht in: %s", async (name, ui) => {
    show(ui);
    if (name === "Handy-Menü") fireEvent.click(screen.getByRole("button", { name: "Menü öffnen" }));
    fireEvent.click(await screen.findByRole("link", { name: "Neuer Chat" }));
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
