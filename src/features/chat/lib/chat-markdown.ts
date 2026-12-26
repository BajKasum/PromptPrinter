import { normalizeFences } from "@/features/chat/lib/normalize-fences";
import { fileBaseName } from "@/shared/lib/file-name";
import { markAiMarkdown } from "@/shared/lib/ai-marker";
import { fmt } from "@/shared/i18n/format";

// A whole chat as one Markdown document: the title, then every message under the name of whoever wrote it.

export type ExportMessage = { role: string; content: string; attachments: string[] };

export type ChatMarkdownLabels = {
  /** Heading above the person's own messages. */
  you: string;
  /** With `{name}`, one line per attachment: the files themselves aren't in the document. */
  attachment: string;
  /** Heading for a chat without a title. */
  untitled: string;
};

/** A title or file name can carry line breaks, which would end the heading or the list entry. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Ends a code block that a cut-off reply left open: it would swallow every message after it. */
function closeFences(markdown: string): string {
  let open = "";
  for (const line of markdown.split("\n")) {
    const [, fence, rest] = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/) ?? [];
    if (!fence) continue;
    if (!open) {
      // Backticks after the fence make it inline code, not a block.
      if (fence[0] !== "`" || !rest.includes("`")) open = fence;
    } else if (fence.startsWith(open) && !rest.trim()) {
      open = "";
    }
  }
  return open ? `${markdown}\n${open}` : markdown;
}

export function chatToMarkdown(title: string, messages: ExportMessage[], labels: ChatMarkdownLabels): string {
  const sections = messages.map(({ role, content, attachments }) =>
    [
      `## ${role === "user" ? labels.you : "Finn"}`,
      attachments.map((name) => `- ${fmt(labels.attachment, { name: oneLine(name) })}`).join("\n"),
      closeFences(normalizeFences(content)).replace(/^(?:[ \t]*\n)+|\s+$/g, ""),
    ]
      .filter(Boolean)
      .join("\n\n")
  );
  return markAiMarkdown([`# ${oneLine(title) || labels.untitled}`, ...sections].join("\n\n") + "\n");
}

export function chatFileName(title: string): string {
  return `${fileBaseName(title, "chat")}.md`;
}
