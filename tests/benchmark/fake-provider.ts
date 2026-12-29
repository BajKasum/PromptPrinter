import { vi } from "vitest";

// Stands in for a model provider in the tests of this folder: answers over `globalThis.fetch` and keeps what was sent.

export type Sent = { url: string; body: Record<string, unknown> };
export type Answer = string | { status: number };

const TOKENS = { prompt_tokens: 100, completion_tokens: 20 };
const event = (data: unknown) => `data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`;

function openAiStream(text: string): string {
  return (
    event({ choices: [{ index: 0, delta: { role: "assistant", content: text }, finish_reason: null }] }) +
    event({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: TOKENS }) +
    event("[DONE]")
  );
}

function anthropicStream(text: string): string {
  const usage = { input_tokens: 100, output_tokens: 1 };
  const events = [
    { type: "message_start", message: { id: "m", type: "message", role: "assistant", content: [], model: "m", stop_reason: null, usage } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 20 } },
    { type: "message_stop" },
  ];
  return events.map((entry) => `event: ${entry.type}\n${event(entry)}`).join("");
}

function geminiStream(text: string): string {
  return event({
    candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20 },
  }).replace(/\n/g, "\r\n");
}

function streamFor(url: string, text: string): string {
  const { hostname } = new URL(url);
  if (hostname === "api.anthropic.com") return anthropicStream(text);
  return hostname === "generativelanguage.googleapis.com" ? geminiStream(text) : openAiStream(text);
}

/** Replaces `fetch` until `vi.unstubAllGlobals()`. */
export function fakeProvider(answer: (sent: Sent) => Answer): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    const request = { url, body: JSON.parse(String(init?.body)) as Record<string, unknown> };
    sent.push(request);
    const given = answer(request);
    if (typeof given !== "string") return new Response("{}", { status: given.status });
    return new Response(streamFor(url, given), { headers: { "content-type": "text/event-stream" } });
  });
  return sent;
}
