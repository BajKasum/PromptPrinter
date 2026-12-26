import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { adminClient, expect, test } from "./support/fixtures";

// Downloading a whole chat from the chat list. Against the real database because only it shows whether a chat longer than one
// answer of PostgREST (1000 rows) arrives complete and whether the attachments' names come along.

const MESSAGES = 1100;

test("ein ganzer Chat lädt vollständig als Markdown herunter", async ({ signedIn: { page, account } }) => {
  const admin = adminClient();
  const chat = await admin
    .from("conversations")
    .insert({ user_id: account.id, title: "Langer Chat für den Export" })
    .select("id")
    .single();
  expect(chat.error).toBeNull();

  const firstId = randomUUID();
  const start = Date.parse("2026-01-01T00:00:00Z");
  const messages = await admin.from("messages").insert(
    Array.from({ length: MESSAGES }, (_, i) => ({
      id: i === 0 ? firstId : randomUUID(),
      user_id: account.id,
      conversation_id: chat.data!.id,
      role: i % 2 ? "assistant" : "user",
      content: `Nachricht ${i}.`,
      created_at: new Date(start + i * 1000).toISOString(),
    }))
  );
  expect(messages.error).toBeNull();
  const attachment = await admin.from("message_attachments").insert({
    user_id: account.id,
    conversation_id: chat.data!.id,
    message_id: firstId,
    name: "vertrag.pdf",
    kind: "text",
    media_type: "text/plain",
    size_bytes: 1,
    storage_path: `${account.id}/${chat.data!.id}/${randomUUID()}.txt`,
  });
  expect(attachment.error).toBeNull();

  await page.goto("/chats");
  await page.getByRole("main").getByRole("link", { name: /Langer Chat für den Export/ }).click({ button: "right" });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Als .md herunterladen", exact: true }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe("langer-chat-fuer-den-export.md");
  const markdown = readFileSync(await file.path(), "utf8");
  expect(markdown).toContain("# Langer Chat für den Export\n\n## Du\n\n- Anhang: vertrag.pdf\n\nNachricht 0.\n");
  expect(markdown.match(/Nachricht \d+\./g)).toEqual(Array.from({ length: MESSAGES }, (_, i) => `Nachricht ${i}.`));
  // Opening the menu and downloading leave the list where it is.
  await expect(page).toHaveURL(/\/chats$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
