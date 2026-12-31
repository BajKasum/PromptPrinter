import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ACCOUNT_CEILINGS, TAGS_PER_PROMPT } from "../src/shared/lib/plans";
import { localSupabase } from "./support/env";
import { adminClient, createAccount, expect, removeAccount, test, type Account } from "./support/fixtures";

// Tags (migration 0066) on the path every signed-in visitor has from the browser console: PostgREST with their JWT and the public
// anon key. The interface has a spec of its own (prompt-tags.spec.ts).

async function asUser(account: Account): Promise<SupabaseClient> {
  const { url, anonKey } = localSupabase();
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error) throw new Error(`E2E: Anmelden fehlgeschlagen: ${error.message}`);
  return client;
}

async function insertId(client: SupabaseClient, table: string, row: Record<string, unknown>): Promise<string> {
  const { data, error } = await client.from(table).insert(row).select("id").single();
  if (error || !data) throw new Error(`E2E: ${table}: ${error?.message}`);
  return data.id as string;
}

const newTag = (client: SupabaseClient, account: Account, name: string) =>
  insertId(client, "prompt_tags", { user_id: account.id, name, color: "accent" });
const newPrompt = (client: SupabaseClient, account: Account) =>
  insertId(client, "saved_prompts", { user_id: account.id, outputs: { prompt: "Text", title: "Brief" } });

test("fremde Tags bleiben unlesbar, unveränderbar und lassen sich nicht verknüpfen", async ({ account }) => {
  const other = await createAccount("tags-other");
  try {
    const [me, them] = [await asUser(account), await asUser(other)];
    const [myTag, myPrompt] = [await newTag(me, account, "Meiner"), await newPrompt(me, account)];
    const [theirTag, theirPrompt] = [await newTag(them, other, "Fremd"), await newPrompt(them, other)];
    expect((await them.from("saved_prompt_tags").insert({ prompt_id: theirPrompt, tag_id: theirTag, user_id: other.id })).error).toBeNull();

    // Read: only the own tag, no foreign link.
    expect((await me.from("prompt_tags").select("id")).data).toEqual([{ id: myTag }]);
    expect((await me.from("saved_prompt_tags").select("tag_id")).data).toEqual([]);

    // Change and delete reach no foreign row.
    expect((await me.from("prompt_tags").update({ name: "Gekapert" }).eq("id", theirTag).select("id")).data).toEqual([]);
    expect((await me.from("prompt_tags").delete().eq("id", theirTag).select("id")).data).toEqual([]);
    expect((await me.from("saved_prompt_tags").delete().eq("tag_id", theirTag).select("tag_id")).data).toEqual([]);

    // Create in a foreign name, or hand an own tag over.
    expect((await me.from("prompt_tags").insert({ user_id: other.id, name: "Untergeschoben", color: "accent" })).error?.code).toBe("42501");
    expect((await me.from("prompt_tags").update({ user_id: other.id }).eq("id", myTag)).error?.code).toBe("42501");

    // Links across accounts: a foreign tag on the own prompt, the own tag on a foreign prompt, a link in a foreign name.
    const link = (prompt_id: string, tag_id: string, user_id: string) =>
      me.from("saved_prompt_tags").insert({ prompt_id, tag_id, user_id });
    expect((await link(myPrompt, theirTag, account.id)).error?.code).toBe("23503");
    expect((await link(theirPrompt, myTag, account.id)).error?.code).toBe("23503");
    expect((await link(theirPrompt, theirTag, other.id)).error?.code).toBe("42501");

    const { data } = await adminClient().from("prompt_tags").select("name, user_id").eq("id", theirTag).single();
    expect(data).toEqual({ name: "Fremd", user_id: other.id });
    expect((await them.from("saved_prompt_tags").select("tag_id")).data).toEqual([{ tag_id: theirTag }]);
  } finally {
    await removeAccount(other.id);
  }
});

test("ohne Anmeldung ist keine der beiden Tabellen erreichbar", async () => {
  const { url, anonKey } = localSupabase();
  const anon = createClient(url, anonKey, { auth: { persistSession: false } });
  for (const table of ["prompt_tags", "saved_prompt_tags"]) {
    expect((await anon.from(table).select("*")).error?.code, table).toBe("42501");
  }
});

test("Name einmal je Konto, Farbe nur aus der Liste", async ({ account }) => {
  const client = await asUser(account);
  await newTag(client, account, "Arbeit");
  const insert = (name: string, color = "accent") =>
    client.from("prompt_tags").insert({ user_id: account.id, name, color });
  expect((await insert("arbeit")).error?.code).toBe("23505");
  expect((await insert("Rot", "#ff0000")).error?.code).toBe("23514");
  expect((await insert(" Rand ")).error?.code).toBe("23514");
  expect((await insert("x".repeat(41))).error?.code).toBe("23514");
});

test("Grenzen: Tags je Konto und je Prompt", async ({ account }) => {
  const client = await asUser(account);
  const rows = Array.from({ length: ACCOUNT_CEILINGS.promptTags.rows }, (_, i) => ({
    user_id: account.id,
    name: `Tag ${i}`,
    color: "neutral",
  }));
  const { data: tags, error } = await client.from("prompt_tags").insert(rows).select("id");
  expect(error).toBeNull();
  expect((await client.from("prompt_tags").insert({ user_id: account.id, name: "zu viel", color: "neutral" })).error?.code).toBe("P0001");

  const prompt = await newPrompt(client, account);
  const links = tags!.slice(0, TAGS_PER_PROMPT + 1).map((tag) => ({ prompt_id: prompt, tag_id: tag.id, user_id: account.id }));
  expect((await client.from("saved_prompt_tags").insert(links.slice(0, TAGS_PER_PROMPT))).error).toBeNull();
  expect((await client.from("saved_prompt_tags").insert(links[TAGS_PER_PROMPT])).error?.code).toBe("P0001");
});

test("Löschen nimmt nur die Verknüpfung mit, nie den Prompt oder den Tag", async ({ account }) => {
  const client = await asUser(account);
  const [a, b] = [await newTag(client, account, "A"), await newTag(client, account, "B")];
  const prompt = await newPrompt(client, account);
  const links = [a, b].map((tag_id) => ({ prompt_id: prompt, tag_id, user_id: account.id }));
  expect((await client.from("saved_prompt_tags").insert(links)).error).toBeNull();

  expect((await client.from("prompt_tags").delete().eq("id", a)).error).toBeNull();
  expect((await client.from("saved_prompt_tags").select("tag_id")).data).toEqual([{ tag_id: b }]);
  expect((await client.from("saved_prompts").select("id")).data).toEqual([{ id: prompt }]);

  expect((await client.from("saved_prompts").delete().eq("id", prompt)).error).toBeNull();
  expect((await client.from("saved_prompt_tags").select("tag_id")).data).toEqual([]);
  expect((await client.from("prompt_tags").select("id")).data).toEqual([{ id: b }]);
});
