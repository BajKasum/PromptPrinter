import type { Msg } from "@/features/chat/lib/chat-wire";
import { MAX_ATTACHMENTS_REQUEST_BYTES, MAX_TRANSCRIPT_MESSAGES } from "@/shared/lib/chat-limits";

/**
 * Whether the chat is private. `leftover`: switched off again, but the input still holds text typed in private; it stays on screen and is
 * not kept as a draft until the input was empty once.
 */
export type Privacy = "off" | "on" | "leftover";

/**
 * The body of POST /api/chat for a private chat. No ids: nothing is stored, and the route rejects every pointer to something stored.
 * The server has no copy of the files, so every question brings its own again, the newest first, until the request is full. Of the rest
 * only the names go along, so that Finn can say what is missing.
 */
export function buildPrivateChatBody(next: Msg[]) {
  let room = MAX_ATTACHMENTS_REQUEST_BYTES;
  const messages = next.slice(-MAX_TRANSCRIPT_MESSAGES).reverse().map(({ role, content, files = [] }) => {
    const sent = files.filter((file) => {
      if (file.sizeBytes > room) return false;
      room -= file.sizeBytes;
      return true;
    });
    const omitted = files.filter((file) => !sent.includes(file));
    return {
      role,
      content,
      ...(sent.length > 0 ? { attachments: sent.map(({ name, mediaType, data }) => ({ name, mediaType, data })) } : {}),
      ...(omitted.length > 0 ? { omittedAttachments: omitted.map(({ name }) => name) } : {}),
    };
  });
  return { temporary: true, messages: messages.reverse() };
}
