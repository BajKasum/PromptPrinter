import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatRowMenu, useChatRowMenu } from "./chat-row-menu";

const toast = vi.fn();
const range = vi.fn();
const getSession = vi.fn();
const downloadFile = vi.fn();
const navigate = vi.fn();

vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/shared/lib/utils", async (original) => ({
  ...(await original<typeof import("@/shared/lib/utils")>()),
  downloadFile: (...args: unknown[]) => downloadFile(...args),
}));
vi.mock("@/shared/supabase/client", () => ({
  createClient: () => {
    const query = { select: () => query, eq: () => query, order: () => query, range };
    return { from: () => query, auth: { getSession } };
  },
}));

const chat = { id: "c1", title: "Meine Idee" };

function Row() {
  const menu = useChatRowMenu();
  return (
    <div>
      <div onContextMenu={menu.onContextMenu} data-testid="row">
        <a
          href="#c1"
          onClick={(e) => {
            e.preventDefault();
            navigate();
          }}
        >
          Meine Idee
        </a>
        <ChatRowMenu chat={chat} menu={menu} />
      </div>
      <p>daneben</p>
    </div>
  );
}

const dialog = () => screen.queryByRole("dialog", { name: "Optionen für Chat „Meine Idee“" });
const opener = () => screen.getByRole("button", { name: "Optionen für Chat „Meine Idee“" });
const item = () => screen.getByRole("button", { name: "Als .md herunterladen" });

/** Fires a right-click and says whether the browser's own menu was suppressed. */
function rightClick(element: Element, init: MouseEventInit = { clientX: 40, clientY: 50 }) {
  const event = createEvent.contextMenu(element, init);
  fireEvent(element, event);
  return event.defaultPrevented;
}

beforeEach(() => {
  vi.clearAllMocks();
  getSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
  range.mockResolvedValue({
    data: [
      { role: "user", content: "Hallo", message_attachments: [{ name: "plan.pdf" }] },
      { role: "assistant", content: "Fertig", message_attachments: [] },
    ],
    error: null,
    count: 2,
  });
});

describe("ChatRowMenu", () => {
  it("opens on right-click at the pointer, without navigating", () => {
    render(<Row />);
    expect(rightClick(screen.getByRole("link"))).toBe(true);
    expect(dialog()).toBeInTheDocument();
    expect(dialog()).toHaveStyle({ left: "40px", top: "50px" });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("leaves the browser's menu alone beside the row", () => {
    render(<Row />);
    expect(rightClick(screen.getByText("daneben"))).toBe(false);
    expect(dialog()).not.toBeInTheDocument();
  });

  it("stands at the row when the menu key reports no position", () => {
    render(<Row />);
    vi.spyOn(screen.getByTestId("row"), "getBoundingClientRect").mockReturnValue(new DOMRect(100, 200, 180, 30));
    rightClick(screen.getByRole("link"), { clientX: 0, clientY: 0 });
    expect(dialog()).toHaveStyle({ left: "108px", top: "230px" });
  });

  it("stays inside the window", () => {
    render(<Row />);
    rightClick(screen.getByRole("link"), { clientX: window.innerWidth + 50, clientY: window.innerHeight + 50 });
    expect(dialog()).toHaveStyle({ left: `${window.innerWidth - 8}px`, top: `${window.innerHeight - 8}px` });
  });

  it("downloads the whole chat with the keyboard alone and gives the focus back", async () => {
    const user = userEvent.setup();
    render(<Row />);
    await user.tab();
    await user.tab();
    expect(opener()).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(item()).toHaveFocus());
    expect(opener()).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(downloadFile).toHaveBeenCalledTimes(1);
    const [name, markdown, mime] = downloadFile.mock.calls[0];
    expect([name, mime]).toEqual(["meine-idee.md", "text/markdown"]);
    expect(markdown).toMatch(/^<!-- ai-generated: true/);
    expect(markdown).toContain("# Meine Idee\n\n## Du\n\n- Anhang: plan.pdf\n\nHallo\n\n## Finn\n\nFertig\n");
    expect(opener()).toHaveFocus();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("closes on Escape and on a click beside it, without reading anything", async () => {
    const user = userEvent.setup();
    render(<Row />);
    await user.click(opener());
    await user.keyboard("{Escape}");
    expect(dialog()).not.toBeInTheDocument();
    await user.click(opener());
    await user.click(dialog()!.parentElement!);
    expect(dialog()).not.toBeInTheDocument();
    expect(range).not.toHaveBeenCalled();
  });

  it("closes on a right-click beside it, instead of opening again there", async () => {
    render(<Row />);
    rightClick(screen.getByRole("link"));
    expect(rightClick(dialog()!.parentElement!)).toBe(true);
    expect(dialog()).not.toBeInTheDocument();
  });

  it("starts one download on a double click and stays open until it is done", async () => {
    let answer: (value: unknown) => void = () => {};
    range.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const user = userEvent.setup();
    render(<Row />);
    await user.click(opener());
    await user.dblClick(item());
    expect(dialog()).toBeInTheDocument();
    expect(range).toHaveBeenCalledTimes(1);
    answer({ data: [{ role: "user", content: "x", message_attachments: null }], error: null, count: 1 });
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(downloadFile).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a read error", () => range.mockResolvedValue({ data: null, error: { message: "down" }, count: null }), "Bitte versuch es erneut."],
    ["a missing session", () => getSession.mockResolvedValue({ data: { session: null } }), "Bitte versuch es erneut."],
    ["a chat without messages", () => range.mockResolvedValue({ data: [], error: null, count: 0 }), "In diesem Chat stehen keine Nachrichten."],
  ])("downloads nothing after %s and says so", async (_, arrange, description) => {
    arrange();
    const user = userEvent.setup();
    render(<Row />);
    await user.click(opener());
    await user.click(item());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Der Chat konnte nicht heruntergeladen werden",
        description,
        variant: "error",
      })
    );
    expect(downloadFile).not.toHaveBeenCalled();
  });
});
