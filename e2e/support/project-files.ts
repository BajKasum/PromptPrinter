import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

/**
 * Uploads a file on the project page through its button, like a person. Not directly into `input[type="file"]`: while a page is
 * streaming, React keeps the content in a hidden block first, a CSS selector finds that copy too, and a file set before hydration is
 * lost. The file dialog only opens once the button works.
 */
export async function uploadProjectFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  const button = page
    .getByRole("complementary", { name: "Projekt-Kontext" })
    .getByRole("button", { name: "Datei hochladen", exact: true });
  await expect(async () => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 1_000 }),
      button.click({ timeout: 1_000 }),
    ]);
    await chooser.setFiles(file);
  }).toPass({ timeout: 30_000 });
}
