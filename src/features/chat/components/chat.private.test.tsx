import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chat } from "./chat";
import { NewChat } from "./new-chat";
import { claimDrafts, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";
import { announceNewChat } from "@/shared/lib/new-chat-signal";

// The private chat in the browser (#560): what goes over the wire, that nothing typed in private is stored, and how it ends.

const replace = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
const insert = vi.fn();
const table = vi.fn();
vi.mock("@/shared/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-anna" } } }) },
    from: (name: string) => {
      table(name);
      return {
        insert: (row: unknown) => {
          insert(row);
          return { select: async () => ({ data: [{ id: "p1" }], error: null }) };
        },
      };
    },
  }),
}));

const ANNA = "user-anna";
const FROM = "22222222-2222-4222-8222-222222222222";
const target = { id: "prompt-7", title: "Brief an Anna", prompt: "Alte Fassung." };
const box = () => screen.getByRole("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: /Senden/ }));
const toggle = () => screen.getByRole("button", { name: "Privater Chat" });
const stored = () => JSON.stringify({ ...window.localStorage, ...window.sessionStorage });
const leave = () => fireEvent(window, new Event("pagehide"));

const PROMPT = "Hier ist er:\n\n```text\nDu bist ein Tutor. Erkläre mir Brüche.\n```";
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
  for (const mock of [replace, refresh, insert, table]) mock.mockReset();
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

  it("trägt die Dateien jeder Frage bei jedem Zug wieder mit, auch nach dem Bearbeiten", async () => {
    const body = answers("Antwort eins", "Antwort zwei", "Antwort drei");
    const user = userEvent.setup();
    render(<NewChat userId={ANNA} />);
    fireEvent.click(toggle());
    await user.upload(screen.getByTestId("attachment-input"), new File(["geheim"], "notiz.txt", { type: "text/plain" }));
    await screen.findByText("notiz.txt");
    type("Frage");
    send();
    await idle();
    type("Mehr");
    send();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    await idle();
    await user.click(screen.getAllByRole("button", { name: "Nachricht bearbeiten" })[0]);
    const field = screen.getByRole("textbox", { name: "Nachricht bearbeiten" });
    fireEvent.change(field, { target: { value: "Frage, neu" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));

    const attachments = [{ name: "notiz.txt", mediaType: "text/plain", data: btoa("geheim") }];
    expect(body(0)).toEqual({ temporary: true, messages: [{ role: "user", content: "Frage", attachments }] });
    expect(body(1).messages).toEqual([
      { role: "user", content: "Frage", attachments },
      { role: "assistant", content: "Antwort eins" },
      { role: "user", content: "Mehr" },
    ]);
    expect(body(2)).toEqual({ temporary: true, messages: [{ role: "user", content: "Frage, neu", attachments }] });
  });

  it("bleibt privat, wenn eine Verfeinerung angetippt wird", async () => {
    const body = answers(PROMPT, "Kürzer");
    render(<NewChat userId={ANNA} />);
    fireEvent.click(toggle());
    type("Frage");
    send();
    await idle();
    fireEvent.click(screen.getByRole("button", { name: "Kürzer" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(Object.keys(body(1))).toEqual(["temporary", "messages"]);
    expect(body(1).messages).toHaveLength(3);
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

describe("Prompt speichern", () => {
  it("legt nur den Prompt an, ohne Chat und ohne eine neue Version anzubieten", async () => {
    answers(PROMPT);
    render(<NewChat userId={ANNA} versionTarget={target} />);
    fireEvent.click(toggle());
    type("Frage zur Klinik");
    send();
    await idle();
    const save = screen.getByRole("button", { name: "Speichern" });
    expect(save).not.toHaveAttribute("aria-expanded");
    fireEvent.click(save);
    await screen.findByRole("button", { name: "Gespeichert" });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0]).toMatchObject({ user_id: ANNA, conversation_id: null, project_id: null });
    expect(JSON.stringify(insert.mock.calls[0][0])).not.toContain("Klinik");
    expect(new Set(table.mock.calls.flat())).toEqual(new Set(["saved_prompts"]));
  });

  it("Gegenprobe: ein normaler Chat bietet die neue Version an", async () => {
    answers(PROMPT);
    render(<NewChat userId={ANNA} versionTarget={target} />);
    type("Frage");
    send();
    await idle();
    expect(screen.getByRole("button", { name: "Speichern" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Sprachmodus", () => {
  it("fragt auch privat zuerst nach der Zustimmung", async () => {
    render(<NewChat userId={ANNA} />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "Sprachmodus öffnen" }));
    expect(await screen.findByRole("dialog", { name: "Spracherkennung deines Browsers" })).toBeInTheDocument();
    expect(box()).toBeInTheDocument();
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

  it("nimmt auch den Entwurf von eben Getipptem sofort weg, nicht erst nach der Schreibpause", () => {
    render(<NewChat userId={ANNA} />);
    type("Brief an die Klinik");
    leave();
    expect(stored()).toContain("Klinik");
    fireEvent.click(toggle());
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

  it("vergisst danach auch den Ausgangspunkt der Adresse", async () => {
    const body = answers("Antwort", PROMPT);
    render(<NewChat userId={ANNA} initialInput="Vorlage" fromPromptId={FROM} versionTarget={target} />);
    fireEvent.click(toggle());
    send();
    await idle();
    act(() => announceNewChat());
    type("Frage");
    send();
    await idle();
    expect(body(1)).not.toHaveProperty("temporary");
    expect(body(1)).not.toHaveProperty("fromPromptId");
    expect(screen.getByRole("button", { name: "Speichern" })).not.toHaveAttribute("aria-expanded");
  });

  it("Gegenprobe: ohne privaten Chat geht der Ausgangspunkt mit", async () => {
    const body = answers(PROMPT);
    render(<NewChat userId={ANNA} initialInput="Vorlage" fromPromptId={FROM} />);
    send();
    await idle();
    expect(body(0)).toHaveProperty("fromPromptId", FROM);
  });

  // Without `userId`: a draft would bring the text back after a restart and hide it.
  it("lässt einen normalen Chat stehen", () => {
    render(<NewChat />);
    type("Text");
    act(() => announceNewChat());
    expect(box()).toHaveValue("Text");
  });
});
