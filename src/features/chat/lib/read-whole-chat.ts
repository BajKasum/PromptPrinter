import type { createClient } from "@/shared/supabase/client";
import { POSTGREST_PAGE_SIZE } from "@/shared/lib/storage-cleanup";
import type { ExportMessage } from "@/features/chat/lib/chat-markdown";

/**
 * Every message of a chat, oldest first, page by page: the chat page itself shows only the newest `MESSAGE_LOAD_LIMIT`.
 *
 * The count of the database decides when the end is reached, not a short page: a server with a lower row limit would otherwise cut
 * the chat unnoticed. THROWS on a read error instead of returning half a chat.
 */
export async function readWholeChat(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  chatId: string
): Promise<ExportMessage[]> {
  const messages: ExportMessage[] = [];
  for (;;) {
    const { data, error, count } = await supabase
      .from("messages")
      .select("role, content, message_attachments(name)", { count: "exact" })
      .eq("conversation_id", chatId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      // Two messages can share a time stamp; without a second column a page boundary between them could repeat or skip one.
      .order("id", { ascending: true })
      .order("created_at", { referencedTable: "message_attachments", ascending: true })
      .range(messages.length, messages.length + POSTGREST_PAGE_SIZE - 1);
    if (error) throw error;
    if (count === null) throw new Error("messages: no count");
    for (const row of data) {
      messages.push({
        role: row.role,
        content: row.content,
        attachments: (row.message_attachments ?? []).map((a) => a.name),
      });
    }
    if (messages.length >= count) return messages;
    if (data.length === 0) throw new Error("messages: page without rows");
  }
}
