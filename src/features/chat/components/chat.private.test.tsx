import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Chat } from "./chat";
import { NewChat } from "./new-chat";
import { claimDrafts, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";
import { announceNewChat } from "@/shared/lib/new-chat-signal";

// The private chat in the browser (#560): what goes over the wire, that nothing typed in private is stored, and how it ends.

const replace = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const ANNA = "user-anna";
const box = () => screen.getByRole("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: /Senden/ }));
const toggle = () => screen.getByRole("button", { name: "Privater Chat" });
const stored = () => JSON.stringify({ ...window.localStorage, ...window.sessionStorage });
const leave = () => fireEvent(window, new Event("pagehide"));

const encoder = new TextEncoder();
const frame = (event: string, data: unknown) => encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
/** Each call answers with the next text; `null` closes the stream in the middle of the reply. */
function answers(...texts: (string | null)[]) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
    const text = texts.shift();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(frame("meta", {}));
        c.enqueue(frame("delta", { text: text ?? "halbe Antw" }));
        if (text) c.enqueue(frame("done", { freePromptsLeft: 1 }));
        c.close();
      },
    });
    return { ok: true, body, json: async () => ({}) };
  });
  vi.stubGlobal("fetch", fetchMock);
  return (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body as string);
}
const idle = () => screen.findByRole("button", { name: /Neu erzeugen|Neu generieren|Antwort neu/ }, { timeout: 4000 });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  replace.mockReset();
  refresh.mockReset();
  claimDrafts(ANNA);
});
afterEach(() => vi.unstubAllGlobals());

describe("der Knopf", () => {
  it("schaltet um und sagt den Zustand in Worten, nur im leeren Chat", async () => {
    answers("Antwort");
    render(<NewChat userId={ANNA} />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("note")).toBeNull();
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("note")).toHaveTextContent("speichert ihn nicht");
    expect(screen.getByRole("note")).toHaveTextContent("KI-Anbieter");

    type("Frage");
    send();
    await idle();
    expect(screen.queryByRole("button", { name: "Privater Chat" })).toBeNull();
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("fehlt in jedem anderen Chat", () => {
    render(<Chat userId={ANNA} projectId="p1" />);
    expect(screen.queryByRole("button", { name: "Privater Chat" })).toBeNull();
  });
});

describe("die Anfrage", () => {
  it("nennt keine IDs, auch nicht beim Neu-Erzeugen und beim Bearbeiten, und ändert die Adresse nie", async () => {
    const body = answers("Antwort eins", "Antwort zwei");
    render(<NewChat userId={ANNA} fromPromptId="99999999-9999-4999-8999-999999999999" />);
    fireEvent.click(toggle());
    type("Frage");
    send();
    fireEvent.click(await idle());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    const expected = { temporary: true, messages: [{ role: "user", content: "Frage" }] };
    expect(body(0)).toEqual(expected);
    expect(body(1)).toEqual(expected);
    await idle();
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("rät nach einem Verbindungsabbruch nicht zum Neuladen", async () => {
    answers(null);
    render(<NewChat userId={ANNA} />);
    fireEvent.click(toggle());
    type("Frage");
    send();
    expect(await screen.findByText(/lade die Seite also nicht neu/)).toBeInTheDocument();
    expect(screen.queryByText(/eventuell schon gespeichert/)).toBeNull();
  });
});

describe("im Browser bleibt nichts zurück", () => {
  it("speichert keinen Entwurf und nimmt den schon gespeicherten weg", () => {
    saveDraft(ANNA, "new", "Brief an die Klinik");
    const { unmount } = render(<NewChat userId={ANNA} />);
    expect(box()).toHaveValue("Brief an die Klinik");
    fireEvent.click(toggle());
    expect(box()).toHaveValue("Brief an die Klinik");
    expect(stored()).not.toContain("Klinik");
    type("Brief an die Klinik, zweite Fassung");
    leave();
    unmount();
    expect(stored()).not.toContain("Klinik");
  });

  it("speichert privat Getipptes auch nach dem Ausschalten nicht, neuen Text danach schon", () => {
    const { unmount } = render(<NewChat userId={ANNA} />);
    fireEvent.click(toggle());
    type("geheim");
    fireEvent.click(toggle());
    expect(box()).toHaveValue("geheim");
    leave();
    type("geheim und mehr");
    leave();
    expect(stored()).not.toContain("geheim");
    type("");
    type("offen");
    unmount();
    expect(loadDraft(ANNA, "new")).toBe("offen");
  });
});

describe("\"Neuer Chat\"", () => {
  it("beendet den privaten Chat und zeigt einen leeren, mit dem aktuellen Stand der Gratis-Prompts", async () => {
    answers("Antwort");
    render(<NewChat userId={ANNA} initialInput="Vorlage" freePromptsLeft={2} />);
    fireEvent.click(toggle());
    type("Frage");
    send();
    await idle();
    act(() => announceNewChat());
    expect(screen.queryByText("Antwort")).toBeNull();
    expect(box()).toHaveValue("");
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("free-prompts-left")).toHaveTextContent("1");
  });

  it("lässt einen normalen Chat stehen", () => {
    render(<NewChat userId={ANNA} />);
    type("Text");
    act(() => announceNewChat());
    expect(box()).toHaveValue("Text");
  });
});
