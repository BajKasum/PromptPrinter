import { chatCompleteStream, type LlmMessage, type LlmOverride } from "@/server/llm";
import { CHAT_SYSTEM_PROMPT } from "@/server/system-prompt";
import { collapseConsecutiveRoles, trimHistory } from "@/features/chat/lib/turn-transcript";
import { splitReply, type Conversation, type Reply } from "./checks";
import type { BenchmarkTask } from "./tasks";

// One conversation with Finn, sent the way a chat turn without a project and without "About me" sends it.
// conversation.test.ts compares the requests with those of src/app/api/chat.

export async function askFinn(messages: LlmMessage[], override?: LlmOverride): Promise<Reply> {
  const reply: Reply = { content: "", truncated: false };
  const stream = chatCompleteStream({
    system: CHAT_SYSTEM_PROMPT,
    messages: collapseConsecutiveRoles(trimHistory(messages)),
    override,
    requestStartedAt: Date.now(),
    onTruncated: () => {
      reply.truncated = true;
    },
  });
  for await (const chunk of stream) reply.content += chunk;
  return reply;
}

/** The request, and when the first reply carries no prompt, the scripted answer once. An empty reply ends it: there is nothing to answer. */
export async function converse(task: BenchmarkTask, override?: LlmOverride): Promise<Conversation> {
  const first = await askFinn(task.messages, override);
  if (!first.content.trim() || splitReply(first.content).blocks.length > 0) return { replies: [first] };
  const second = await askFinn(
    [...task.messages, { role: "assistant", content: first.content }, { role: "user", content: task.answer }],
    override
  );
  return { replies: [first, second] };
}
