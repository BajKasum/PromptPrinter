import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { intro, steps, title } from "./how-it-works-data";

// #247: Die Startseite sagte in keinem sichtbaren Satz, was PromptPrinter ist. Der Absatz nennt Namen und Kategorie
// im selben Satz und hält die Markenregeln ein (CLAUDE.md): Finns Ich-Form, kein Jargon, keine Bau-Tools.
describe("Startseite: Absatz zu dem, was PromptPrinter ist", () => {
  it("beginnt mit dem Namen und sagt in diesem Satz, was es ist", () => {
    const first = intro.split(". ")[0];
    expect(first).toMatch(/^PromptPrinter is a prompt generator/);
  });

  it("nennt die KI, für die der Prompt gedacht ist, ohne sich auf eine festzulegen", () => {
    expect(intro).toMatch(/ChatGPT, Claude, Gemini or any other AI/);
  });

  it("spricht in Finns Ich-Form und redet die Person direkt an", () => {
    expect(intro).toMatch(/\bI'm Finn\b/);
    expect(intro).toMatch(/\b(you|your)\b/);
    expect(intro).not.toMatch(/\b(we|our|us)\b/i);
  });

  it("nennt keine Bau-Tools, keine Zielgruppe Vibe-Coder und keinen Fachjargon", () => {
    expect(intro).not.toMatch(/Lovable|Cursor|\bv0\b|Bolt|Vibe|Blueprint|\bPRD\b|Long-Context|Artifact|Artefact|\bRLS\b|Schema/i);
  });

  it("sagt nichts über Preise, Messwerte oder Versprechen, die der Code nicht hält", () => {
    expect(intro).not.toMatch(/€|\$|\d+\s?%|\bfree\b|\bguarantee/i);
  });

  // Entscheid zu #247: die Schlüsselwörter im Root-Layout bleiben (Google ignoriert sie, bei sechs Einträgen schaden sie
  // nicht), und der Begriff steht jetzt zusätzlich im sichtbaren Text. Fällt er dort aus den Schlüsselwörtern, stimmt
  // der Kommentar in how-it-works-data.ts nicht mehr.
  it("der Begriff steht auch in den Schlüsselwörtern des Root-Layouts", () => {
    const layout = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");
    expect(layout).toContain('"prompt generator"');
  });

  it("bleibt bei den drei Schritten der Ablaufbeschreibung", () => {
    expect(title).toBe("From idea to finished prompt in three steps.");
    expect(steps).toHaveLength(3);
  });
});
