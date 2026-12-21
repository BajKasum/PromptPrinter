import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parseEnvValue, readEnvFile } from "../../scripts/check-env.mjs";

const dir = mkdtempSync(join(tmpdir(), "promptprinter-check-env-"));
let next = 0;

function envFile(contents: string): string {
  const path = join(dir, `env-${next++}`);
  writeFileSync(path, contents);
  return path;
}

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("parseEnvValue", () => {
  it("keeps a hash inside quotes but drops one after a value", () => {
    expect(parseEnvValue('"a#b"')).toBe("a#b");
    expect(parseEnvValue("'a#b'")).toBe("a#b");
    expect(parseEnvValue("1 # laptop")).toBe("1");
    expect(parseEnvValue('"abc" # note')).toBe("abc");
  });

  it("keeps a hash that is not preceded by whitespace", () => {
    expect(parseEnvValue("abc#def")).toBe("abc#def");
  });
});

describe("readEnvFile", () => {
  it("skips whole-line comments and keeps an empty value", () => {
    expect(readEnvFile(envFile("# comment\nA_KEY=value\nB_KEY=\n"))).toEqual({ A_KEY: "value", B_KEY: "" });
  });

  it("reads an inline comment after an unquoted value", () => {
    expect(readEnvFile(envFile("A_KEY=1 # my laptop\n"))).toEqual({ A_KEY: "1" });
  });

  it("reads a quoted value containing a hash and one followed by a comment", () => {
    expect(readEnvFile(envFile('A_KEY="a#b"\nB_KEY="abc" # note\nC_KEY=\'def\' # note\n'))).toEqual({
      A_KEY: "a#b",
      B_KEY: "abc",
      C_KEY: "def",
    });
  });

  it("recognises SELF_HOSTED=1 with and without a trailing comment", () => {
    for (const line of ["SELF_HOSTED=1", "SELF_HOSTED=1 # my laptop"]) {
      const vars = readEnvFile(envFile(`${line}\n`)) as Record<string, string> | null;
      expect(vars?.SELF_HOSTED?.trim(), line).toBe("1");
    }
  });

  it("returns null when the file is missing", () => {
    expect(readEnvFile(join(dir, "does-not-exist"))).toBeNull();
  });
});
