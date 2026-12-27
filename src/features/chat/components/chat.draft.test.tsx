import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Chat } from "./chat";
import { claimDrafts, clearAllDrafts, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";

// Unsent text as a draft of its chat (use-chat-draft.ts, storage in chat-drafts.ts): it comes back, stays with its chat, disappears on
// sending and never leaves the browser on its own.

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: vi.fn() }) }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
const replace = vi.fn();

const ANNA = "user-anna";
const CHAT_A = "11111111-1111-4111-8111-111111111111";
const CHAT_B = "22222222-2222-4222-8222-222222222222";
const box = () => screen.getByRole("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const clickSend = () => fireEvent.click(screen.getByRole("button", { name: /Senden/ }));
const stored = () => JSON.stringify({ ...window.localStorage });

const encoder = new TextEncoder();
/** A reply the test feeds piece by piece. */
function openReply() {
  const handle: { controller?: ReadableStreamDefaultController<Uint8Array> } = {};
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (handle.controller = c) });
  const fetchMock = vi.fn(async (..._args: unknown[]) => ({ ok: true, body, json: async () => ({}) }));
  vi.stubGlobal("fetch", fetchMock);
  const event = (name: string, data: unknown) =>
    act(async () => void handle.controller!.enqueue(encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)));
  return { fetchMock, event, close: () => act(async () => handle.controller!.close()) };
}

beforeEach(() => {
  window.localStorage.clear();
  replace.mockReset();
  claimDrafts(ANNA);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ungesendeter Text kommt zurück", () => {
  it("steht nach dem Verlassen wieder in seinem Chat, und nur dort", () => {
    const a = render(<Chat userId={ANNA} initialConversationId={CHAT_A} />);
    type("Text in A");
    a.unmount();

    const b = render(<Chat userId={ANNA} initialConversationId={CHAT_B} />);
    expect(box()).toHaveValue("");
    type("Text in B");
    b.unmount();

    render(<Chat userId={ANNA} initialConversationId={CHAT_A} />).unmount();
    const again = render(<Chat userId={ANNA} initialConversationId={CHAT_A} />);
    expect(box()).toHaveValue("Text in A");
    again.unmount();
    render(<Chat userId={ANNA} initialConversationId={CHAT_B} />);
    expect(box()).toHaveValue("Text in B");
  });

  it("trennt den neuen Chat vom neuen Chat eines Projekts", () => {
    const general = render(<Chat userId={ANNA} />);
    type("ohne Projekt");
    general.unmount();
    const project = render(<Chat userId={ANNA} projectId="p1" />);
    expect(box()).toHaveValue("");
    type("im Projekt");
    project.unmount();
    expect(loadDraft(ANNA, "new")).toBe("ohne Projekt");
    expect(loadDraft(ANNA, "new:p1")).toBe("im Projekt");
    // The project's id goes along, deleting the project finds the draft by it.
    expect(stored()).toContain('\\"project\\":\\"p1\\"');
  });

  it("übersteht den doppelten Effektlauf von StrictMode", () => {
    saveDraft(ANNA, "new", "Entwurf");
    render(
      <StrictMode>
        <Chat userId={ANNA} />
      </StrictMode>
    );
    expect(box()).toHaveValue("Entwurf");
    expect(loadDraft(ANNA, "new")).toBe("Entwurf");
  });

  it("zeigt einem anderen Konto nichts und räumt den fremden Entwurf weg", () => {
    saveDraft(ANNA, "new", "Annas Text");
    render(<Chat userId="user-ben" />);
    expect(box()).toHaveValue("");
    expect(stored()).not.toContain("Annas Text");
  });

  it("speichert ohne Konto nichts", () => {
    const { unmount } = render(<Chat />);
    type("Text");
    unmount();
    expect(window.localStorage).toHaveLength(0);
  });
});

describe("wann gespeichert wird", () => {
  it("nach einer kurzen Pause, nicht bei jedem Tastendruck", () => {
    vi.useFakeTimers();
    render(<Chat userId={ANNA} />);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    for (const text of ["H", "Ha", "Hallo"]) {
      type(text);
      act(() => void vi.advanceTimersByTime(499));
    }
    expect(setItem).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(loadDraft(ANNA, "new")).toBe("Hallo");
  });

  it("sofort, wenn die Seite verschwindet oder in den Hintergrund geht", () => {
    render(<Chat userId={ANNA} />);
    type("eins");
    fireEvent(window, new Event("pagehide"));
    expect(loadDraft(ANNA, "new")).toBe("eins");

    type("zwei");
    fireEvent(document, new Event("visibilitychange"));
    expect(loadDraft(ANNA, "new")).toBe("eins");
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    expect(loadDraft(ANNA, "new")).toBe("zwei");
  });

  it("schreibt nach dem Abmelden nichts zurück, auch nicht beim Verlassen", () => {
    const { unmount } = render(<Chat userId={ANNA} />);
    type("geheim");
    clearAllDrafts();
    unmount();
    expect(stored()).not.toContain("geheim");
  });
});

describe("wann der Entwurf verschwindet", () => {
  it("sofort beim Leeren und beim Senden", async () => {
    const { fetchMock } = openReply();
    saveDraft(ANNA, CHAT_A, "Entwurf");
    render(<Chat userId={ANNA} initialConversationId={CHAT_A} />);
    type("");
    expect(loadDraft(ANNA, CHAT_A)).toBeNull();

    type("Frage");
    fireEvent(window, new Event("pagehide"));
    expect(loadDraft(ANNA, CHAT_A)).toBe("Frage");
    clickSend();
    expect(loadDraft(ANNA, CHAT_A)).toBeNull();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it("löst selbst keine Anfrage aus, weder beim Tippen noch beim Zurückholen", () => {
    const { fetchMock } = openReply();
    const beacon = vi.fn();
    vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), { sendBeacon: beacon }));
    const first = render(<Chat userId={ANNA} />);
    type("nur hier");
    first.unmount();
    render(<Chat userId={ANNA} />);
    expect(box()).toHaveValue("nur hier");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });
});

describe("der erste Zug eines neuen Chats", () => {
  it("nimmt Text, der während der Antwort entsteht, zum Chat mit seiner Kennung mit", async () => {
    const { event, close } = openReply();
    const { unmount } = render(<Chat userId={ANNA} />);
    type("Frage");
    clickSend();
    await event("meta", { conversationId: CHAT_A });
    await event("delta", { text: "Ant" });
    type("schon die nächste");
    fireEvent(window, new Event("pagehide"));
    expect(loadDraft(ANNA, "new")).toBe("schon die nächste");

    await event("done", { conversationId: CHAT_A });
    await close();
    expect(replace).toHaveBeenCalledWith(`/chats/${CHAT_A}`, { scroll: false });
    unmount();

    expect(loadDraft(ANNA, "new")).toBeNull();
    render(<Chat userId={ANNA} initialConversationId={CHAT_A} />);
    expect(box()).toHaveValue("schon die nächste");
  });

  it("lässt beim Umzug den Entwurf in Ruhe, den inzwischen ein anderer Tab beim neuen Chat hat", async () => {
    const { event, close } = openReply();
    render(<Chat userId={ANNA} />);
    type("Frage");
    clickSend();
    await event("meta", { conversationId: CHAT_A });
    saveDraft(ANNA, "new", "aus dem anderen Tab");
    await event("delta", { text: "Antwort" });
    await event("done", { conversationId: CHAT_A });
    await close();
    expect(replace).toHaveBeenCalledWith(`/chats/${CHAT_A}`, { scroll: false });
    expect(loadDraft(ANNA, "new")).toBe("aus dem anderen Tab");
  });

  it("behält den Text beim neuen Chat, wenn der Zug scheitert: seine Unterhaltung gibt es dann nicht mehr", async () => {
    const { event } = openReply();
    const { unmount } = render(<Chat userId={ANNA} />);
    type("Frage");
    clickSend();
    await event("meta", { conversationId: CHAT_A });
    await event("error", { detail: "Anbieter antwortet nicht." });
    await waitFor(() => expect(box()).toHaveValue("Frage"));
    unmount();

    expect(loadDraft(ANNA, CHAT_A)).toBeNull();
    render(<Chat userId={ANNA} />);
    expect(box()).toHaveValue("Frage");
  });
});

describe("Als Ausgangspunkt nutzen (?from=)", () => {
  it("überschreibt kein schon gefülltes Feld, auch nicht in einem Chat mit Kennung", () => {
    saveDraft(ANNA, CHAT_A, "alter Entwurf");
    render(<Chat userId={ANNA} initialConversationId={CHAT_A} initialInput="Starttext" />);
    expect(box()).toHaveValue("Starttext");
  });

  it("der Starttext gewinnt, der Entwurf des neuen Chats bleibt liegen", () => {
    saveDraft(ANNA, "new", "mein Entwurf");
    const { unmount } = render(<Chat userId={ANNA} initialInput="Starttext" />);
    expect(box()).toHaveValue("Starttext");
    type("Starttext, geändert");
    type("");
    type("anders");
    unmount();
    expect(loadDraft(ANNA, "new")).toBe("mein Entwurf");
  });

  it("speichert unter der Kennung, sobald der Chat eine hat, und lässt den anderen Entwurf in Ruhe", async () => {
    saveDraft(ANNA, "new", "mein Entwurf");
    const { event, close } = openReply();
    const { unmount } = render(<Chat userId={ANNA} initialInput="Starttext" />);
    clickSend();
    await event("meta", { conversationId: CHAT_A });
    await event("delta", { text: "Antwort" });
    type("weiter");
    await event("done", { conversationId: CHAT_A });
    await close();
    unmount();
    expect(loadDraft(ANNA, CHAT_A)).toBe("weiter");
    expect(loadDraft(ANNA, "new")).toBe("mein Entwurf");
  });
});

it("ohne Speicher (gesperrt oder voll) schreiben und senden wie sonst", async () => {
  for (const method of ["getItem", "setItem", "removeItem", "key"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
  }
  const { fetchMock } = openReply();
  render(<Chat userId={ANNA} />);
  type("Frage");
  fireEvent(window, new Event("pagehide"));
  expect(box()).toHaveValue("Frage");
  clickSend();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(String((fetchMock.mock.calls[0][1] as RequestInit).body)).toContain("Frage");
});
