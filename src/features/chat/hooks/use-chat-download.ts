"use client";

import "client-only";

import { useRef, useState } from "react";
import { chatFileName, chatToMarkdown } from "@/features/chat/lib/chat-markdown";
import { readWholeChat } from "@/features/chat/lib/read-whole-chat";
import { useT } from "@/shared/i18n/provider";
import { captureError } from "@/shared/lib/observability";
import { downloadFile } from "@/shared/lib/utils";
import { createClient } from "@/shared/supabase/client";
import { useToast } from "@/shared/ui/toast";

/** Downloads a whole chat as Markdown. If it can't be read completely, there is a message and no file. */
export function useChatDownload() {
  const t = useT();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef<Promise<void> | null>(null);

  async function run(chat: { id: string; title: string }) {
    setBusy(true);
    try {
      const supabase = createClient();
      // The session in the browser is enough here: RLS decides what is readable, `user_id` only narrows it once more.
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) throw new Error("no session");
      const messages = await readWholeChat(supabase, userId, chat.id);
      if (messages.length === 0) {
        toast({ title: t.chat.downloadFailed, description: t.chat.downloadEmpty, variant: "error" });
        return;
      }
      const markdown = chatToMarkdown(chat.title, messages, {
        you: t.chat.downloadYou,
        attachment: t.chat.downloadAttachment,
        untitled: t.chat.downloadUntitled,
      });
      downloadFile(chatFileName(chat.title), markdown, "text/markdown");
    } catch (error) {
      captureError("chat.download_failed", error, { conversationId: chat.id });
      toast({ title: t.chat.downloadFailed, description: t.chat.tryAgain, variant: "error" });
    } finally {
      running.current = null;
      setBusy(false);
    }
  }

  /** Settles when the file is there or the message is shown. A second call meanwhile waits for the first. */
  function download(chat: { id: string; title: string }): Promise<void> {
    running.current ??= run(chat);
    return running.current;
  }

  return { download, busy };
}
