import { describe, expect, it, vi } from "vitest";
import { readWholeChat } from "./read-whole-chat";

type Row = { role: string; content: string; message_attachments: { name: string }[] | null };
type Page = { data: Row[] | null; error: unknown; count: number | null };

/** A chat with `total` messages on a server that delivers at most `maxRows` per answer. */
function fakeClient(total: number, { maxRows = 1000, failAt = Infinity }: { maxRows?: number; failAt?: number } = {}) {
  const filters: [string, unknown][] = [];
  const orders: string[] = [];
  const range = vi.fn(async (from: number, to: number): Promise<Page> => {
    if (from >= failAt) return { data: null, error: { message: "down" }, count: null };
    const length = Math.max(0, Math.min(total, to + 1, from + maxRows) - from);
    const data = Array.from({ length }, (_, i) => ({
      role: (from + i) % 2 ? "assistant" : "user",
      content: `m${from + i}`,
      message_attachments: from + i === 0 ? [{ name: "a.pdf" }] : null,
    }));
    return { data, error: null, count: total };
  });
  const query = {
    select: vi.fn(() => query),
    eq: (column: string, value: unknown) => (filters.push([column, value]), query),
    order: (column: string, options: { referencedTable?: string }) => (
      options.referencedTable || orders.push(column), query
    ),
    range,
  };
  const client = { from: () => query } as unknown as Parameters<typeof readWholeChat>[0];
  return { client, range, filters, orders };
}

describe("readWholeChat", () => {
  it("reads a chat of several pages completely and in order", async () => {
    const { client, range } = fakeClient(2300);
    const messages = await readWholeChat(client, "u1", "c1");
    expect(messages.map((m) => m.content)).toEqual(Array.from({ length: 2300 }, (_, i) => `m${i}`));
    expect(range).toHaveBeenCalledTimes(3);
    expect(messages[0]).toEqual({ role: "user", content: "m0", attachments: ["a.pdf"] });
    expect(messages[1].attachments).toEqual([]);
  });

  it("loses nothing on a server with a lower row limit", async () => {
    expect(await readWholeChat(fakeClient(700, { maxRows: 300 }).client, "u1", "c1")).toHaveLength(700);
  });

  it("asks no further when the last page is exactly full", async () => {
    const { client, range } = fakeClient(1000);
    expect(await readWholeChat(client, "u1", "c1")).toHaveLength(1000);
    expect(range).toHaveBeenCalledTimes(1);
  });

  it("narrows to chat and owner and sorts by time, then id", async () => {
    const { client, filters, orders } = fakeClient(1);
    await readWholeChat(client, "u1", "c1");
    expect(filters).toEqual([["conversation_id", "c1"], ["user_id", "u1"]]);
    expect(orders).toEqual(["created_at", "id"]);
  });

  it("throws when a later page fails, instead of returning half a chat", async () => {
    await expect(readWholeChat(fakeClient(1500, { failAt: 1000 }).client, "u1", "c1")).rejects.toEqual({
      message: "down",
    });
  });

  it("throws when rows are missing, instead of asking forever", async () => {
    await expect(readWholeChat(fakeClient(5, { maxRows: 0 }).client, "u1", "c1")).rejects.toThrow();
  });
});
