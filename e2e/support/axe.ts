import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";

const AXE = readFileSync(createRequire(__filename).resolve("axe-core/axe.min.js"), "utf8");
const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Violation = { id: string; nodes: { target: unknown[] }[] };
type AxeWindow = { axe: { run: (root: Document, options: object) => Promise<{ violations: Violation[] }> } };

/** Every violation as "rule: element", an empty list if the page is clean. */
export async function violations(page: Page): Promise<string[]> {
  // Through the debugging protocol and not as a <script>, the page's policy would block that.
  await page.evaluate(AXE);
  return page.evaluate(async (tags) => {
    // A text that is still fading in has less contrast than the finished page.
    await Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished));
    const { violations: found } = await (window as unknown as AxeWindow).axe.run(document, { runOnly: tags });
    return found.flatMap((v) => v.nodes.map((node) => `${v.id}: ${node.target.join(" ")}`));
  }, RULES);
}
