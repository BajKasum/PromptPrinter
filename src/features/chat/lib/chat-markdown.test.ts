import { describe, expect, it } from "vitest";
import { AI_GENERATED_MARKER } from "@/shared/lib/ai-marker";
import { chatFileName, chatToMarkdown, type ExportMessage } from "./chat-markdown";

const labels = { you: "You", attachment: "Attachment: {name}", untitled: "Chat" };
const user = (content: string, attachments: string[] = []): ExportMessage => ({ role: "user", content, attachments });
const finn = (content: string): ExportMessage => ({ role: "assistant", content, attachments: [] });
const build = (messages: ExportMessage[], title = "My chat") => chatToMarkdown(title, messages, labels);

describe("chatToMarkdown", () => {
  it("writes marker, title and every message under its role, in order", () => {
    expect(build([user("An idea"), finn("A question?"), user("An answer"), finn("```text\nThe prompt\n```")])).toBe(
      `${AI_GENERATED_MARKER}\n\n# My chat\n\n## You\n\nAn idea\n\n## Finn\n\nA question?\n\n## You\n\nAn answer\n\n## Finn\n\n\`\`\`text\nThe prompt\n\`\`\`\n`
    );
  });

  it("lists the attachments by name, also on a message without text", () => {
    expect(build([user("Look", ["contract.pdf", "a\nb.png"])])).toContain(
      "## You\n\n- Attachment: contract.pdf\n- Attachment: a b.png\n\nLook"
    );
    expect(build([user("", ["photo.jpg"]), finn("Nice")])).toContain("- Attachment: photo.jpg\n\n## Finn");
  });

  it("closes a code block that was cut off, so the next message stays outside", () => {
    expect(build([finn("````text\nhalf a pro"), user("Go on")])).toContain("half a pro\n````\n\n## You\n\nGo on");
  });

  it.each([
    ["a shorter fence inside", "````text\n```\nx\n````"],
    ["inline code at the start of a line", "```x``` is code"],
    ["a closed block of tildes", "~~~\n```\n~~~"],
  ])("adds no fence for %s", (_, content) => {
    expect(build([finn(content)])).toContain(`## Finn\n\n${content}\n`);
    expect(build([finn(content)]).endsWith(`${content}\n`)).toBe(true);
  });

  it("keeps the text as it is, indentation of the first line included", () => {
    expect(build([user("\n    code $& {name}\n\n\n  two\n\n")])).toContain("## You\n\n    code $& {name}\n\n\n  two\n");
  });

  it("keeps the heading on one line and names a chat without a title", () => {
    expect(build([user("x")], " Two\n lines ")).toContain("\n# Two lines\n");
    expect(build([user("x")], "  ")).toContain("\n# Chat\n");
  });
});

describe("chatFileName", () => {
  it.each([
    ["Brief an den Vermieter: Küche", "brief-an-den-vermieter-kueche.md"],
    ["", "chat.md"],
    ["🎉 / ..", "chat.md"],
    ["../../etc/passwd", "etc-passwd.md"],
  ])("%j becomes %s", (title, name) => {
    expect(chatFileName(title)).toBe(name);
  });

  it("cuts a very long title, without a dash at the end", () => {
    expect(chatFileName("a".repeat(59) + " " + "b".repeat(200))).toBe(`${"a".repeat(59)}.md`);
  });
});
