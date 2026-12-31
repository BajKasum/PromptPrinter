import { describe, expect, it, vi } from "vitest";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";
import { duplicateSavedPrompt, duplicateTitle } from "./duplicate-saved-prompt";
import type { createClient } from "@/shared/supabase/client";

/** insert(row).select("id, created_at"): records the row, answers as told. */
function fakeSupabase(answer: { data: unknown; error: { code?: string } | null }) {
  const insert = vi.fn((_row: Record<string, unknown>) => ({
    select: async (_columns: string) => answer,
  }));
  const supabase = { from: vi.fn((_table: string) => ({ insert })) };
  return { supabase: supabase as unknown as ReturnType<typeof createClient>, insert };
}

const written = {
  data: [{ id: "p2", created_at: "2026-12-28T10:00:00.000Z" }],
  error: null,
};

describe("duplicateTitle", () => {
  it("appends the suffix", () => {
    expect(duplicateTitle("Alter Name", " (copy)")).toBe("Alter Name (copy)");
  });

  it("cuts a title at the limit in front of the suffix, never inside it", () => {
    const title = duplicateTitle("x".repeat(TITLE_MAX), " (copy)");
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(title.endsWith("… (copy)")).toBe(true);
  });

  it("keeps a title that fits exactly with the suffix whole", () => {
    const base = "x".repeat(TITLE_MAX - " (copy)".length);
    expect(duplicateTitle(base, " (copy)")).toBe(`${base} (copy)`);
  });
});

describe("duplicateSavedPrompt", () => {
  it("inserts the same text and project, without chat, as the owner", async () => {
    const { supabase, insert } = fakeSupabase(written);
    const result = await duplicateSavedPrompt(supabase, {
      userId: "u1",
      title: "Alter Name",
      content: "Du bist ein hilfreicher Assistent.",
      projectId: "proj1",
      suffix: " (copy)",
    });
    expect(insert).toHaveBeenCalledWith({
      project_id: "proj1",
      conversation_id: null,
      user_id: "u1",
      outputs: { prompt: "Du bist ein hilfreicher Assistent.", title: "Alter Name (copy)" },
    });
    expect(result).toEqual({
      status: "written",
      id: "p2",
      title: "Alter Name (copy)",
      createdAt: "2026-12-28T10:00:00.000Z",
    });
  });

  it("keeps a prompt without a project without one", async () => {
    const { supabase, insert } = fakeSupabase(written);
    await duplicateSavedPrompt(supabase, {
      userId: "u1",
      title: "Alter Name",
      content: "Text",
      suffix: " (Kopie)",
    });
    expect(insert.mock.calls[0][0].project_id).toBeNull();
    expect(insert.mock.calls[0][0].outputs).toEqual({ prompt: "Text", title: "Alter Name (Kopie)" });
  });

  it("reports the account ceiling as full, so nothing was created", async () => {
    const { supabase } = fakeSupabase({ data: null, error: { code: "P0001" } });
    const result = await duplicateSavedPrompt(supabase, {
      userId: "u1",
      title: "Alter Name",
      content: "Text",
      suffix: " (copy)",
    });
    expect(result).toEqual({ status: "full" });
  });

  it("reports any other error as failed", async () => {
    const { supabase } = fakeSupabase({ data: null, error: { code: "42501" } });
    const result = await duplicateSavedPrompt(supabase, {
      userId: "u1",
      title: "Alter Name",
      content: "Text",
      suffix: " (copy)",
    });
    expect(result).toEqual({ status: "failed" });
  });
});
