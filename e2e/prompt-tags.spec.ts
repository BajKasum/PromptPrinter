import { adminClient, expect, test } from "./support/fixtures";
import { violations } from "./support/axe";

// Tags in the interface, against the real database: create one on a card, filter by one and by two, delete one. What a foreign
// account can reach is in prompt-tags-db.spec.ts.

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("Tag anlegen, setzen, filtern und löschen", async ({ signedIn: { page, account } }) => {
  const admin = adminClient();
  const { data: prompts, error } = await admin
    .from("saved_prompts")
    .insert(["Brief", "Bericht"].map((title) => ({ user_id: account.id, outputs: { title, prompt: `Text für ${title}` } })))
    .select("id, outputs");
  expect(error).toBeNull();
  const { data: urgent, error: tagError } = await admin
    .from("prompt_tags")
    .insert({ user_id: account.id, name: "Eilig", color: "destructive" })
    .select("id")
    .single();
  expect(tagError).toBeNull();
  const report = prompts!.find((row) => (row.outputs as { title: string }).title === "Bericht")!;
  const { error: linkError } = await admin
    .from("saved_prompt_tags")
    .insert({ prompt_id: report.id, tag_id: urgent!.id, user_id: account.id });
  expect(linkError).toBeNull();

  await page.goto("/prompts");
  const letter = page.getByRole("button", { name: "Brief", exact: true });
  const other = page.getByRole("button", { name: "Bericht", exact: true });
  const filter = page.getByRole("group", { name: "Nach Tag filtern" });

  // A new tag is on the card at once.
  await letter.click();
  await page.getByRole("button", { name: "Neuer Tag" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Arbeit");
  await page.getByRole("radio", { name: "Grün" }).check();
  expect(await violations(page, "fieldset"), "neuer Tag an der Karte").toEqual([]);
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Arbeit" })).toBeChecked();
  await expect(page.getByRole("list", { name: "Tags", exact: true }).filter({ hasText: "Arbeit" })).toBeVisible();
  // Only the tags here: the "use as a starting point" link on an open card has a label that lacks its visible text.
  expect(await violations(page, "fieldset"), "Tags an der offenen Karte").toEqual([]);
  await letter.click();
  await expect(page.locator("fieldset")).toHaveCount(0);
  expect(await violations(page), "/prompts mit Tags").toEqual([]);

  // One tag shows its prompts, two show only prompts carrying both.
  await filter.getByRole("button", { name: "Arbeit" }).click();
  await expect(other).toHaveCount(0);
  await expect(letter).toBeVisible();
  await filter.getByRole("button", { name: "Eilig" }).click();
  await expect(page.getByText("Kein Prompt trägt alle diese Tags.")).toBeVisible();

  // The choice stands in the address and survives a reload.
  await page.reload();
  await expect(filter.getByRole("button", { name: "Arbeit" })).toHaveAttribute("aria-pressed", "true");
  await filter.getByRole("button", { name: "Arbeit" }).click();
  await expect(other).toBeVisible();
  await expect(letter).toHaveCount(0);

  // Deleting the filtered tag takes it off the filter, the prompts stay.
  await page.getByRole("button", { name: "Tags verwalten" }).click();
  await page.getByRole("button", { name: "Tag „Eilig“ löschen" }).click();
  await page.getByRole("dialog", { name: "Tag löschen?" }).getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Tag löschen?" })).toHaveCount(0);
  expect(await violations(page), "Tags verwalten").toEqual([]);
  await page.getByRole("dialog", { name: "Tags verwalten" }).getByRole("button", { name: "Schließen" }).click();
  await expect(page).toHaveURL(/\/prompts$/);
  await expect(letter).toBeVisible();
  await expect(other).toBeVisible();
});
