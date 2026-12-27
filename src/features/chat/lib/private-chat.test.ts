import { describe, expect, it } from "vitest";
import { buildPrivateChatBody } from "./private-chat";
import type { Msg } from "./chat-wire";
import { MAX_ATTACHMENTS_REQUEST_BYTES, MAX_TRANSCRIPT_MESSAGES } from "@/shared/lib/chat-limits";
import { chatRequestSchema } from "@/shared/lib/schemas";

const file = (name: string, sizeBytes = 10) => ({ id: name, name, kind: "text" as const, mediaType: "text/plain", sizeBytes, data: "YQ==" });
const ask = (content: string, files?: ReturnType<typeof file>[]): Msg => ({ id: `id-${content}`, role: "user", content, files });
const reply = (content: string): Msg => ({ id: `id-${content}`, role: "assistant", content });

describe("buildPrivateChatBody", () => {
  it("nennt keine einzige ID und besteht das Schema der Route", () => {
    const body = buildPrivateChatBody([ask("Frage", [file("a.txt")]), reply("Antwort"), ask("Mehr")]);
    expect(body).toEqual({
      temporary: true,
      messages: [
        { role: "user", content: "Frage", attachments: [{ name: "a.txt", mediaType: "text/plain", data: "YQ==" }] },
        { role: "assistant", content: "Antwort" },
        { role: "user", content: "Mehr" },
      ],
    });
    expect(chatRequestSchema.safeParse(body).success).toBe(true);
  });

  it("schickt höchstens die neuesten Nachrichten, in ihrer Reihenfolge", () => {
    const all = Array.from({ length: MAX_TRANSCRIPT_MESSAGES + 3 }, (_, i) => ask(String(i)));
    const sent = buildPrivateChatBody(all).messages.map((m) => m.content);
    expect(sent).toHaveLength(MAX_TRANSCRIPT_MESSAGES);
    expect(sent[0]).toBe("3");
  });

  it("füllt die Anfrage mit den neuesten Dateien, von den übrigen gehen nur die Namen mit", () => {
    const half = MAX_ATTACHMENTS_REQUEST_BYTES / 2;
    const [oldest, middle, newest] = buildPrivateChatBody([
      ask("alt", [file("alt.txt", 1)]),
      ask("mitte", [file("mitte.txt", half)]),
      ask("neu", [file("neu.txt", half)]),
    ]).messages;
    expect(newest.attachments?.[0].name).toBe("neu.txt");
    expect(middle.attachments?.[0].name).toBe("mitte.txt");
    expect(oldest).toEqual({ role: "user", content: "alt", omittedAttachments: ["alt.txt"] });
  });
});
