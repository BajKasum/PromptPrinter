import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ASSISTANT_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { exportPromptFile } from "@/shared/lib/prompt-export";
import { MAX_IMPORT_BYTES } from "@/shared/lib/prompt-import";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";
import { de } from "@/shared/i18n/messages/de";
import { ImportPrompt } from "./import-prompt";

// Importing a prompt file on /prompts and in a project (#558, #616): the preview shows what is saved, only "Speichern" writes, every unusable file gets
// its reason. The parser itself is covered by shared/lib/prompt-import.test.ts.

const replace = vi.fn();
const insert = vi.fn();
const table = vi.fn();
const answer = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/shared/supabase/client", () => ({
  createClient: () => ({
    from: (name: string) => {
      table(name);
      return { insert: (row: unknown) => (insert(row), { select: () => answer() }) };
    },
  }),
}));

const t = de.prompts.import;
const PROMPT = "Schreib einen Brief an [Name des Vermieters].\n\n<img src=x onerror=alert(1)>";
const EXPORTED = exportPromptFile({
  prompt: PROMPT,
  title: "Brief",
  fill: { values: {}, skipped: new Set<string>() },
  systemFromFirstParagraph: false,
});

const input = () => screen.getByLabelText(t.fileLabel, { selector: "input" });
const file = (content: BlobPart, name: string) => new File([content], name);
const user = userEvent.setup({ applyAccept: false });

async function choose(chosen: File) {
  await user.upload(input(), chosen);
  return screen.findByRole("dialog");
}
const titleField = () => screen.getByRole("textbox", { name: t.titleField });
const saveButton = () => screen.getByRole("button", { name: de.common.save });

beforeEach(() => {
  for (const mock of [replace, insert, table, answer]) mock.mockReset();
  answer.mockResolvedValue({ data: [{ id: "neu-1" }], error: null });
});

describe("ImportPrompt", () => {
  beforeEach(() => {
    render(<ImportPrompt userId="user-1" />);
  });

  it("öffnet mit dem Knopf die Dateiauswahl", async () => {
    const click = vi.spyOn(input() as HTMLInputElement, "click");
    await user.click(screen.getByRole("button", { name: t.open }));
    expect(click).toHaveBeenCalledOnce();
  });

  it("zeigt Titel und Text als reinen Text und speichert davor nichts", async () => {
    const dialog = await choose(file(EXPORTED, "brief.prompt.md"));
    expect(titleField()).toHaveValue("Brief");
    expect(titleField()).toHaveFocus();
    expect(screen.getByLabelText(t.preview).textContent).toBe(PROMPT);
    expect(dialog.querySelector("img")).toBeNull();
    expect(table).not.toHaveBeenCalled();
  });

  it("speichert mit eigener user_id und geändertem Titel und öffnet den neuen Prompt", async () => {
    await choose(file(EXPORTED, "brief.prompt.md"));
    await user.clear(titleField());
    await user.type(titleField(), "  Mein Brief ");
    await user.click(saveButton());

    expect(table).toHaveBeenCalledExactlyOnceWith("saved_prompts");
    expect(insert).toHaveBeenCalledExactlyOnceWith({
      project_id: null,
      user_id: "user-1",
      outputs: { prompt: PROMPT, title: "Mein Brief" },
    });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/prompts?open=neu-1");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each([
    ["Abbrechen", () => user.click(screen.getByRole("button", { name: de.common.cancel }))],
    ["Escape", () => user.keyboard("{Escape}")],
  ])("speichert mit %s nichts und nimmt dieselbe Datei noch einmal", async (_name, leave) => {
    const chosen = file("Mein Prompt", "notiz.txt");
    await choose(chosen);
    await leave();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(table).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(input()).toHaveValue("");
    await choose(chosen);
    expect(titleField()).toHaveValue("Mein Prompt");
  });

  it("speichert ohne Titel nicht, auch nicht mit Enter, und hält die Titelgrenze", async () => {
    await choose(file("Mein Prompt", "notiz.md"));
    expect(titleField()).toHaveAttribute("maxlength", String(TITLE_MAX));
    fireEvent.change(titleField(), { target: { value: "   " } });
    expect(saveButton()).toBeDisabled();
    fireEvent.submit(titleField().closest("form")!);
    expect(insert).not.toHaveBeenCalled();
    // Past the field's own limit the write still cuts.
    fireEvent.change(titleField(), { target: { value: "x".repeat(TITLE_MAX + 5) } });
    await user.click(saveButton());
    expect(insert.mock.lastCall![0].outputs.title).toHaveLength(TITLE_MAX);
  });

  it("speichert im Titel kein halbes Emoji, das die Datenbank ablehnt", async () => {
    await choose(file("Mein Prompt", "notiz.md"));
    fireEvent.change(titleField(), { target: { value: "Brief \ud83d" } });
    await user.click(saveButton());
    expect(insert.mock.lastCall![0].outputs.title).toBe("Brief");
  });

  const failures: [string, () => File, string][] = [
    ["eine andere Endung", () => file("Text", "brief.pdf"), t.failures.type],
    ["eine leere Datei", () => file("", "leer.md"), t.failures.empty],
    ["nur Leerraum", () => file(" \n\n ", "leer.txt"), t.failures.empty],
    ["Binärdaten", () => file(new Uint8Array([0xff, 0xfe, 0, 1]), "bild.txt"), t.failures.notText],
    ["einen kaputten Kopf", () => file('---\ntitle: "offen\n---\nText', "brief.prompt.md"), t.failures.header],
    [
      "zu viele Zeichen",
      () => file("x".repeat(MAX_ASSISTANT_MESSAGE_CHARS + 1), "lang.txt"),
      t.failures.tooLong.replace("{chars}", MAX_ASSISTANT_MESSAGE_CHARS.toLocaleString("de-CH")),
    ],
  ];
  it.each(failures)("nennt für %s den Grund und speichert nichts", async (_name, make, message) => {
    await choose(make());
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(screen.queryByRole("button", { name: de.common.save })).toBeNull();
    expect(table).not.toHaveBeenCalled();
  });

  it("liest eine zu grosse Datei gar nicht erst", async () => {
    const big = file("x", "gross.txt");
    Object.defineProperty(big, "size", { value: MAX_IMPORT_BYTES + 1 });
    const read = vi.fn();
    Object.defineProperty(big, "arrayBuffer", { value: read });
    await choose(big);
    expect(screen.getByRole("alert")).toHaveTextContent("höchstens 256 KB");
    expect(read).not.toHaveBeenCalled();
  });

  it("meldet eine Datei, die der Browser nicht lesen kann", async () => {
    const gone = file("Text", "weg.txt");
    Object.defineProperty(gone, "arrayBuffer", { value: () => Promise.reject(new DOMException("weg", "NotFoundError")) });
    await choose(gone);
    expect(screen.getByRole("alert").textContent).toBe(t.failures.unreadable);
  });

  it("nimmt nach einem Fehler eine andere Datei, mit dem Fokus im Titel", async () => {
    await choose(file("", "leer.md"));
    const click = vi.spyOn(input() as HTMLInputElement, "click");
    await user.click(screen.getByRole("button", { name: t.otherFile }));
    expect(click).toHaveBeenCalledOnce();
    await choose(file("Mein Prompt", "notiz.md"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(titleField()).toHaveFocus();
  });

  it.each([
    ["ein volles Konto", { data: null, error: { code: "P0001", message: "Obergrenze des Kontos erreicht" } }, t.full],
    ["einen anderen Fehler", { data: null, error: { code: "42501", message: "denied" } }, t.saveFailed],
    ["keine geschriebene Zeile", { data: [], error: null }, t.saveFailed],
  ])("meldet %s im offenen Dialog, und der Titel bleibt", async (_name, result, message) => {
    answer.mockResolvedValueOnce(result);
    await choose(file("Mein Prompt", "notiz.md"));
    await user.type(titleField(), " neu");
    await user.click(saveButton());
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(titleField()).toHaveValue("Mein Prompt neu");
    expect(replace).not.toHaveBeenCalled();
    await user.click(saveButton());
    expect(replace).toHaveBeenCalledOnce();
  });

  it("nimmt die Meldung beim nächsten Versuch und bei der nächsten Datei weg", async () => {
    const failed = { data: null, error: { code: "42501", message: "denied" } };
    answer.mockResolvedValueOnce(failed);
    await choose(file("Mein Prompt", "notiz.md"));
    await user.click(saveButton());
    expect(screen.getByRole("alert")).toBeInTheDocument();

    let finish!: (result: unknown) => void;
    answer.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await user.click(saveButton());
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => finish(failed));
    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: de.common.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await choose(file("Anderer Prompt", "zwei.md"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("schreibt nur einmal und schliesst nicht, solange gespeichert wird", async () => {
    let finish!: (result: unknown) => void;
    answer.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await choose(file("Mein Prompt", "notiz.md"));
    const form = titleField().closest("form")!;
    await user.click(saveButton());
    expect(screen.getByRole("button", { name: t.saving })).toBeDisabled();
    expect(screen.getByRole("button", { name: de.common.cancel })).toBeDisabled();
    expect(titleField()).toHaveAttribute("readonly");
    fireEvent.submit(form);
    await user.keyboard("{Escape}");
    expect(titleField()).toBeInTheDocument();
    expect(insert).toHaveBeenCalledOnce();
    await act(async () => finish({ data: [{ id: "neu-1" }], error: null }));
    expect(replace).toHaveBeenCalledOnce();
  });
});

describe("ImportPrompt in einem Projekt", () => {
  it("speichert erst mit dem Knopf, in dieses Projekt, und bleibt auf dessen Seite", async () => {
    render(<ImportPrompt userId="user-1" projectId="p-1" />);
    await choose(file(EXPORTED, "brief.prompt.md"));
    expect(table).not.toHaveBeenCalled();
    await user.click(saveButton());

    expect(insert).toHaveBeenCalledExactlyOnceWith({
      project_id: "p-1",
      user_id: "user-1",
      outputs: { prompt: PROMPT, title: "Brief" },
    });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/projects/p-1/results?open=neu-1");
  });
});
