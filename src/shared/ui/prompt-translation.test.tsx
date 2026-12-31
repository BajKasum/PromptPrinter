import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PromptTranslation } from "./prompt-translation";
import { de } from "@/shared/i18n/messages/de";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";

const fetchMock = vi.fn();
const insert = vi.fn();
const refresh = vi.fn();
const getUser = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/shared/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser },
    from: () => ({ insert: (row: unknown) => ({ select: async () => insert(row) }) }),
  }),
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": status === 200 ? "application/json" : "application/problem+json" } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () => json({ translation: "Write to [Name]." }));
  insert.mockResolvedValue({ data: [{ id: "p2" }], error: null });
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
});
afterEach(() => vi.unstubAllGlobals());

async function translate(props: Partial<Parameters<typeof PromptTranslation>[0]> = {}) {
  const user = userEvent.setup();
  const view = render(<PromptTranslation prompt="Schreib an [Name]." {...props} />);
  await user.click(screen.getByRole("button", { name: "Übersetzen" }));
  await user.click(screen.getByRole("button", { name: "English" }));
  return { user, ...view };
}

describe("PromptTranslation", () => {
  it("offers five languages, English first, and works with the keyboard alone", async () => {
    const user = userEvent.setup();
    render(<PromptTranslation prompt="Schreib an [Name]." />);
    await user.tab();
    await user.keyboard("{Enter}");
    const group = screen.getByRole("group", { name: "In welche Sprache?" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["English", "Deutsch", "Français", "Italiano", "Español"]);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("region", { name: "Übersetzung: English" })).toHaveTextContent("Write to [Name].");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/translate",
      expect.objectContaining({ body: JSON.stringify({ prompt: "Schreib an [Name].", language: "en" }) })
    );
    expect(screen.getByText(de.translate.done)).toHaveAttribute("role", "status");
    expect(screen.getByRole("button", { name: "English" })).toHaveFocus();
  });

  it("sends one request at a time and stops it when it disappears", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const { user, unmount } = await translate();
    await user.click(screen.getByRole("button", { name: "Français" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Übersetze in English…")).toBeInTheDocument();
    unmount();
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it("fills the translation with what stands in the original's form, also later, and saves the placeholders", async () => {
    const { user, rerender } = await translate();
    await screen.findByText("Write to [Name].");
    rerender(<PromptTranslation prompt="Schreib an [Name]." fill={{ values: { name: "Frau Muster" }, skipped: new Set() }} />);
    expect(screen.getByText("Write to Frau Muster.")).toBeInTheDocument();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Kopieren" }));
    expect(writeText).toHaveBeenCalledWith("Write to Frau Muster.");
    await user.click(screen.getByRole("button", { name: de.translate.save }));
    expect(insert.mock.calls[0][0].outputs.prompt).toBe("Write to [Name].");
  });

  it("saves a new prompt in the project and leads to it", async () => {
    const { user } = await translate({ title: "Brief", projectId: "pr1" });
    await user.click(await screen.findByRole("button", { name: de.translate.save }));
    expect(insert).toHaveBeenCalledWith({
      project_id: "pr1",
      user_id: "u1",
      outputs: { prompt: "Write to [Name].", title: "Brief (English)" },
    });
    expect(await screen.findByRole("link", { name: de.translate.open })).toHaveAttribute("href", expect.stringContaining("open=p2"));
    const saved = screen.getByRole("button", { name: "Gespeichert" });
    expect(saved).toHaveFocus();
    await user.click(saved);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it("keeps the language in the title of a long one", async () => {
    const { user } = await translate({ title: "x".repeat(TITLE_MAX) });
    await user.click(await screen.findByRole("button", { name: de.translate.save }));
    const { title } = insert.mock.calls[0][0].outputs;
    expect(title).toHaveLength(TITLE_MAX);
    expect(title).toMatch(/x… \(English\)$/);
  });

  it.each([
    ["full", { data: null, error: { code: "P0001", message: "limit" } }, de.prompts.import.full],
    ["failed", { data: null, error: { code: "x", message: "secret" } }, de.prompts.import.saveFailed],
  ])("says so if saving is %s", async (_name, result, text) => {
    insert.mockResolvedValue(result);
    const { user } = await translate();
    await user.click(await screen.findByRole("button", { name: de.translate.save }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it.each([
    ["the route's text", async () => json({ detail: "Zu lang." }, 400), "Zu lang."],
    ["the network text", async () => Promise.reject(new TypeError("Failed to fetch")), de.common.networkError],
    ["its own text for a foreign page", async () => new Response("<html>", { status: 504 }), de.translate.failed],
    ["its own text for an empty answer", async () => json({}), de.translate.failed],
  ])("shows %s on failure", async (_name, reply, text) => {
    fetchMock.mockImplementation(reply);
    await translate();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.queryByRole("region")).toBeNull();
  });
});
