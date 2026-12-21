import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// scripts/take-screenshots.mjs signs in through the real login form. It runs only by hand against a running server, so a renamed field would stand out only there: this test pins the selectors to the form.

const script = readFileSync("scripts/take-screenshots.mjs", "utf8");
const form = readFileSync("src/features/auth/components/sign-in-experience.tsx", "utf8");

describe("Screenshot-Skript", () => {
  const typed = [...script.matchAll(/loginPage\.type\("#([\w-]+)",\s*(EMAIL|PASSWORD)\b/g)].map((m) => [m[2], m[1]]);

  it("füllt Adresse und Passwort", () => {
    expect(typed.map(([value]) => value)).toEqual(["EMAIL", "PASSWORD"]);
  });

  it.each(typed)("das Feld für %s (#%s) gibt es im Anmeldeformular", (_value, id) => {
    expect(form).toContain(`id="${id}"`);
  });

  it("schickt das Formular über seinen Absende-Knopf ab", () => {
    expect(script).toContain(`loginPage.click('button[type="submit"]')`);
    expect(form).toContain('type="submit"');
  });
});
