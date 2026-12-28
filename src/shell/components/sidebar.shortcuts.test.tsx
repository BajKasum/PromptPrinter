import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tablesClient } from "@tests/support/supabase-tables";
import { de } from "@/shared/i18n/messages/de";
import { Dialog } from "@/shared/ui/dialog";
import { DEFAULT_SIDEBAR_WIDTH, Sidebar } from "./sidebar";

// The keys that work anywhere in the app, with the real sidebar, palette and list of shortcuts: what "?" opens, what closes it, and
// where it stays a character.

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/chats",
  useRouter: () => ({ push, refresh: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "dark", setTheme: vi.fn() }) }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/shared/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: "user-1" } } } }) },
    from: tablesClient().from,
  }),
}));

const list = () => screen.queryByRole("dialog", { name: de.shortcuts.title });
const palette = () => screen.queryByRole("dialog", { name: de.palette.dialog });
const gone = (dialog: () => HTMLElement | null) => waitFor(() => expect(dialog()).not.toBeInTheDocument());

/** Presses a key where the focus is, as the browser does. `false`: the browser's own action was prevented. */
function press(init: KeyboardEventInit, target: Element = document.activeElement ?? document.body) {
  let proceeded = true;
  act(() => {
    proceeded = fireEvent.keyDown(target, init);
  });
  return proceeded;
}

const QUESTION: KeyboardEventInit = { key: "?", shiftKey: true };

function renderApp(page?: React.ReactNode) {
  return render(
    <>
      <Sidebar initialCollapsed={false} initialWidth={DEFAULT_SIDEBAR_WIDTH} chats={[]} projects={[]} />
      <main>
        <button>Auf der Seite</button>
        {page}
      </main>
    </>
  );
}

beforeEach(() => {
  push.mockClear();
});

describe('"?" and the list of shortcuts', () => {
  it("opens the list and closes it again, the focus returns", async () => {
    renderApp();
    const before = screen.getByRole("button", { name: "Auf der Seite" });
    act(() => before.focus());

    expect(press(QUESTION)).toBe(false);
    expect(list()).toBeInTheDocument();
    await waitFor(() => expect(list()).toContainElement(document.activeElement as HTMLElement));

    expect(press(QUESTION)).toBe(false);
    await gone(list);
    expect(before).toHaveFocus();
  });

  it("closes with Escape", async () => {
    renderApp();
    press(QUESTION);
    press({ key: "Escape" });
    await gone(list);
  });

  it("closes with a click outside, not with one inside", async () => {
    renderApp();
    press(QUESTION);
    fireEvent.mouseDown(list()!);
    press({ key: "a" });
    expect(list()).toBeInTheDocument();
    fireEvent.mouseDown(list()!.parentElement!);
    await gone(list);
  });

  it.each([
    ["an input", <input key="f" data-testid="field" />],
    ["the chat's textarea", <textarea key="f" data-testid="field" />],
    ["a select", <select key="f" data-testid="field" />],
    ["an editable element", <div key="f" data-testid="field" contentEditable suppressContentEditableWarning />],
    [
      "text inside an editable element",
      <div key="f" contentEditable suppressContentEditableWarning>
        <b data-testid="field">fett</b>
      </div>,
    ],
  ])("stays a character in %s", (_name, field) => {
    renderApp(field);
    expect(press(QUESTION, screen.getByTestId("field"))).toBe(true);
    expect(list()).not.toBeInTheDocument();
  });

  it("does nothing under another open dialog", () => {
    renderApp(
      <Dialog open label="Rückfrage" onClose={() => {}}>
        <button>Drin</button>
      </Dialog>
    );
    press(QUESTION);
    expect(list()).not.toBeInTheDocument();
  });

  it("does nothing over the command palette, neither from its field nor beside it", async () => {
    renderApp();
    press({ key: "k", ctrlKey: true });
    const field = await screen.findByRole("textbox", { name: de.palette.input });
    expect(press(QUESTION, field)).toBe(true);
    press(QUESTION, document.body);
    expect(list()).not.toBeInTheDocument();
    expect(palette()).toBeInTheDocument();
  });

  it.each([
    ["with Ctrl", { ctrlKey: true }],
    ["with ⌘", { metaKey: true }],
    ["held down", { repeat: true }],
    ["in the middle of IME input", { isComposing: true }],
  ])("does nothing %s", (_name, extra) => {
    renderApp();
    expect(press({ ...QUESTION, ...extra })).toBe(true);
    expect(list()).not.toBeInTheDocument();
  });

  it("opens from the command palette, and closing gives the focus back to the page", async () => {
    renderApp();
    const before = screen.getByRole("button", { name: "Auf der Seite" });
    act(() => before.focus());
    press({ key: "k", ctrlKey: true });
    const field = await screen.findByRole("textbox", { name: de.palette.input });
    fireEvent.change(field, { target: { value: "tastenkürzel" } });
    press({ key: "Enter" }, field);
    await gone(palette);
    expect(list()).toBeInTheDocument();

    press({ key: "Escape" });
    await gone(list);
    expect(before).toHaveFocus();
  });
});

describe("The other shortcuts while the list is open", () => {
  it.each([
    [",", false, "/settings"],
    ["U", true, "/usage"],
    ["S", true, "/prompts"],
  ])("Ctrl or ⌘ with %s (shift: %s) goes to %s and closes the list", async (key, shiftKey, href) => {
    renderApp();
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      press(QUESTION);
      expect(list()).toBeInTheDocument();
      expect(press({ key, shiftKey, ...modifier })).toBe(false);
      expect(push).toHaveBeenLastCalledWith(href);
      await gone(list);
    }
    expect(push).toHaveBeenCalledTimes(2);
  });

  it("closes the command palette on the way to a page too", async () => {
    renderApp();
    press({ key: "k", ctrlKey: true });
    press({ key: ",", ctrlKey: true });
    expect(push).toHaveBeenCalledWith("/settings");
    await gone(palette);
  });

  it("Ctrl+K leads from the list to the command palette", async () => {
    renderApp();
    press(QUESTION);
    press({ key: "k", ctrlKey: true });
    expect(palette()).toBeInTheDocument();
    await gone(list);
  });
});
