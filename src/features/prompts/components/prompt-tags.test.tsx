import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fmt } from "@/shared/i18n/format";
import { de } from "@/shared/i18n/messages/de";
import { TAGS_PER_PROMPT } from "@/shared/lib/plans";
import type { PromptTag } from "@/shared/lib/prompt-tags";
import { PromptTagsProvider } from "./prompt-tags-provider";
import { SavedPromptList } from "./saved-prompt-list";
import { TagFilter } from "./tag-filter";

const router = { refresh: vi.fn(), push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

type Call = { table: string; action: string; values?: unknown; filters: [string, unknown][] };
let calls: Call[] = [];
/** The error code the next write answers with. */
let code: string | undefined;
/** The next write finds no row, as after a deletion in another tab. */
let gone = false;

vi.mock("@/shared/supabase/client", () => ({
  createClient: () => ({
    from: (table: string) => {
      const call: Call = { table, action: "select", filters: [] };
      calls.push(call);
      const answer = () => {
        const error = code && call.action !== "select" ? { code, message: "refused" } : null;
        const row = { id: "new", name: "x", color: "accent", ...(call.values as object) };
        return { error, row: error ? null : row };
      };
      const set = (action: string) => (values?: unknown) => {
        Object.assign(call, { action, values });
        return chain;
      };
      const chain = {
        select: () => chain,
        insert: set("insert"),
        update: set("update"),
        delete: set("delete"),
        eq: (column: string, value: unknown) => {
          call.filters.push([column, value]);
          return chain;
        },
        single: async () => ({ data: answer().row, error: answer().error }),
        maybeSingle: async () => ({ data: null, error: null }),
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: gone ? [] : [answer().row], error: answer().error }).then(resolve),
      };
      return chain;
    },
  }),
}));

const writes = () => calls.filter((call) => call.action !== "select");
const tag = (id: string, name: string): PromptTag => ({ id, name, color: "accent" });
const WORK = tag("w", "Arbeit");
const MAIL = tag("m", "Briefe");

function openCard(tags = [WORK, MAIL], tagIds = ["w"]) {
  const prompt = { id: "p-1", title: "Mein Prompt", content: "Text", createdAt: "2026-12-01T00:00:00Z", tagIds };
  render(
    <PromptTagsProvider initial={tags} userId="user-1">
      <SavedPromptList prompts={[prompt]} userId="user-1" />
    </PromptTagsProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /Mein Prompt/ }));
}
const chips = () => {
  const list = screen.queryByRole("list", { name: de.tags.title });
  return list ? within(list).getAllByRole("listitem").map((item) => item.textContent) : [];
};
const box = (name: string) => screen.getByRole("checkbox", { name });
const save = (name: string) => {
  fireEvent.change(screen.getByLabelText(de.tags.name), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: de.common.save }));
};

function openManager(wanted: string[] = []) {
  render(
    <PromptTagsProvider initial={[MAIL, WORK]} userId="user-1">
      <TagFilter wanted={wanted} total="2 Prompts" />
    </PromptTagsProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: de.tags.manage }));
}

beforeEach(() => {
  calls = [];
  code = undefined;
  gone = false;
  vi.clearAllMocks();
});

describe("Tags an der Karte", () => {
  it("setzt einen Tag und nimmt ihn weg, beides mit user_id", async () => {
    openCard();
    expect(chips()).toEqual(["Arbeit"]);

    fireEvent.click(box("Briefe"));
    expect(chips()).toEqual(["Arbeit", "Briefe"]);
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    fireEvent.click(box("Arbeit"));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));

    expect(chips()).toEqual(["Briefe"]);
    expect(writes()).toEqual([
      { table: "saved_prompt_tags", action: "insert", values: { prompt_id: "p-1", tag_id: "m", user_id: "user-1" }, filters: [] },
      { table: "saved_prompt_tags", action: "delete", values: undefined, filters: [["prompt_id", "p-1"], ["tag_id", "w"], ["user_id", "user-1"]] },
    ]);
  });

  it.each([
    ["42501", de.tags.problems.failed],
    ["P0001", fmt(de.tags.promptFull, { count: TAGS_PER_PROMPT })],
  ])("nimmt einen abgelehnten Tag zurück und sagt warum (%s)", async (refused, message) => {
    code = refused;
    openCard();
    fireEvent.click(box("Briefe"));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(chips()).toEqual(["Arbeit"]);
  });

  it("schreibt bei einem Doppelklick nur einmal", async () => {
    openCard();
    fireEvent.click(box("Briefe"));
    fireEvent.click(box("Briefe"));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(writes().map((call) => call.action)).toEqual(["insert"]);
    expect(box("Briefe")).toBeChecked();
  });

  it("sperrt weitere Tags an der Grenze, die gesetzten bleiben abwählbar", () => {
    const tags = Array.from({ length: TAGS_PER_PROMPT + 1 }, (_, i) => tag(`t${i}`, `Tag ${i}`));
    openCard(tags, tags.slice(1).map(({ id }) => id));
    expect(box("Tag 0")).toBeDisabled();
    expect(box("Tag 1")).toBeEnabled();
  });

  it("legt einen Tag an und setzt ihn gleich", async () => {
    openCard();
    fireEvent.click(screen.getByRole("button", { name: de.tags.add }));
    save("  Neu ");
    await waitFor(() => expect(chips()).toEqual(["Arbeit", "Neu"]));
    expect(writes().map(({ table, values }) => [table, values])).toEqual([
      ["prompt_tags", { name: "Neu", color: "accent", user_id: "user-1" }],
      ["saved_prompt_tags", { prompt_id: "p-1", tag_id: "new", user_id: "user-1" }],
    ]);
  });
});

describe("Filterleiste und Verwaltung", () => {
  it("wählt Tags dazu, ab und löscht den Filter über die Adresse", () => {
    render(
      <PromptTagsProvider initial={[MAIL, WORK]} userId="user-1">
        <TagFilter wanted={["w"]} total="2 Prompts" />
      </PromptTagsProvider>
    );
    expect(screen.getByRole("button", { name: "Arbeit", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Briefe", pressed: false }));
    fireEvent.click(screen.getByRole("button", { name: "Arbeit" }));
    fireEvent.click(screen.getByRole("button", { name: de.tags.clear }));
    expect(router.push.mock.calls.map(([path]) => path)).toEqual(["/prompts?tag=w&tag=m", "/prompts", "/prompts"]);
  });

  it("benennt um, mit user_id", async () => {
    openManager();
    fireEvent.click(await screen.findByRole("button", { name: fmt(de.tags.edit, { name: "Arbeit" }) }));
    fireEvent.click(screen.getByRole("radio", { name: de.tags.colors.warning }));
    save("Büro");
    expect(await screen.findByRole("button", { name: fmt(de.tags.edit, { name: "Büro" }) })).toBeInTheDocument();
    expect(writes()).toEqual([
      { table: "prompt_tags", action: "update", values: { name: "Büro", color: "warning" }, filters: [["id", "w"], ["user_id", "user-1"]] },
    ]);
  });

  it.each([
    ["23505", de.tags.problems.taken],
    ["P0001", de.tags.problems.full],
  ])("behält die Eingabe, wenn die Datenbank ablehnt (%s)", async (refused, message) => {
    code = refused;
    openManager();
    fireEvent.click(await screen.findByRole("button", { name: de.tags.add }));
    save("Neu");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText(de.tags.name)).toHaveValue("Neu");
  });

  it("sagt es, wenn der Tag beim Umbenennen schon gelöscht ist", async () => {
    gone = true;
    openManager();
    fireEvent.click(await screen.findByRole("button", { name: fmt(de.tags.edit, { name: "Arbeit" }) }));
    save("Büro");
    expect(await screen.findByRole("alert")).toHaveTextContent(de.tags.problems.failed);
  });

  it("löscht erst nach der Rückfrage und nimmt den Tag aus dem Filter", async () => {
    openManager(["w", "m"]);
    fireEvent.click(await screen.findByRole("button", { name: fmt(de.tags.remove, { name: "Arbeit" }) }));
    expect(writes()).toEqual([]);
    const confirm = await screen.findByRole("dialog", { name: de.tags.removeTitle });
    fireEvent.click(within(confirm).getByRole("button", { name: de.common.delete }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/prompts?tag=m", { scroll: false }));
    expect(writes()).toEqual([
      { table: "prompt_tags", action: "delete", values: undefined, filters: [["id", "w"], ["user_id", "user-1"]] },
    ]);
  });
});
