import { test, expect } from "./support/fixtures";
import { E2E_ORIGIN } from "./support/env";

// The list of keyboard shortcuts behind "?": it opens and closes with the key, leaves the question mark to the chat's input field, and
// a shortcut from the list leads to its page and closes it.

test.describe("Tastenkürzel", () => {
  test('"?" öffnet und schliesst die Liste, im Chat bleibt es ein Zeichen', async ({ signedIn: { page } }) => {
    await page.goto("/chats/new");
    const list = page.getByRole("dialog", { name: "Tastenkürzel" });
    const composer = page.getByLabel("Nachricht an Finn");

    // The shortcut listens only once the page is hydrated. Outside the field: the chat may have put the focus there.
    await expect(async () => {
      await composer.blur();
      await page.keyboard.press("?");
      await expect(list).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 30_000 });
    await page.keyboard.press("?");
    await expect(list).toBeHidden();

    await composer.click();
    await page.keyboard.type("Wie geht das?");
    await expect(composer).toHaveValue("Wie geht das?");
    await expect(list).toHaveCount(0);

    await composer.blur();
    await page.keyboard.press("?");
    await expect(list).toBeVisible();
    await page.keyboard.press("Control+Shift+U");
    await expect(page).toHaveURL(`${E2E_ORIGIN}/usage`);
    await expect(list).toBeHidden();
  });
});
