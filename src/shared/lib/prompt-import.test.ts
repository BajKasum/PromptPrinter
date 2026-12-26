import { describe, expect, it } from "vitest";
import { markAiMarkdown } from "@/shared/lib/ai-marker";
import { MAX_ASSISTANT_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { exportPromptFile } from "@/shared/lib/prompt-export";
import { MAX_IMPORT_BYTES, importPromptFile, rejectBeforeReading } from "@/shared/lib/prompt-import";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";

const read = (name: string, text: string) => importPromptFile(name, new TextEncoder().encode(text), "Ersatz");
const prompt = (text: string, name = "x.prompt.md") => {
  const result = read(name, text);
  return result.ok ? result.prompt : result.reason;
};
const title = (text: string, name = "x.prompt.md") => {
  const result = read(name, text);
  return result.ok ? result.title : result.reason;
};

describe("Hin und zurück mit exportPromptFile", () => {
  it.each([
    ["Platzhalter", "Schreib an [Name des Vermieters] wegen [Thema]. Gruss, [dein Name]"],
    ["gleiche Variablennamen", "[Name!] und [Name?]"],
    ["Namen, die YAML anders läse", "[true] und [2 Tage] und [null]"],
    ["Dollarzeichen und Umlaute", "Zahle [Betrag $& in $1] für [Grösse der Tür]"],
    ["wörtliche Klammern neben Platzhaltern", "Nutze {{user_name}} und [Ort], aber {{ x }} bleibt."],
    ["nur wörtliche Klammern", "Hallo {{user_name}}"],
    ["Trennlinien im Text", "Teil eins\n---\ntitle: kein Kopf\n---\nTeil zwei"],
    ["Text wie ein Kopf", "---\ntitle: gehört zum Prompt\n---\nText"],
    ["Code, HTML und Backslashes", "```js\nconst a = `C:\\neu`;\n```\n\n<script>alert(1)</script> \"q\" 😀"],
  ])("%s", (_name, text) => {
    for (const systemFromFirstParagraph of [false, true]) {
      const file = exportPromptFile({ prompt: text, title: 'Brief: "A" # 1', systemFromFirstParagraph });
      expect(read("x.prompt.md", file)).toEqual({ ok: true, title: 'Brief: "A" # 1', prompt: text });
      expect(prompt(file.replace(/\n/g, "\r\n"))).toBe(text);
    }
  });

  it("stellt die Systemnachricht samt ihren Platzhaltern wieder an den Anfang", () => {
    const text = "Du bist [Rolle].\n\nSchreib über [Thema].\n\nKurz.";
    const file = exportPromptFile({ prompt: text, title: "T", systemFromFirstParagraph: true });
    expect(file).toContain('system: "Du bist {{rolle}}."');
    expect(prompt(file)).toBe(text);
  });
});

describe("Kopf aus anderen Werkzeugen", () => {
  it("liest Werte in jeder üblichen Schreibweise und überspringt fremde Schlüssel", () => {
    const head = "---\n# Notiz\nmode: agent\ntools: ['a', 'b']\nmodel:\n  name: x\n\ntitle: Mein Titel # Notiz\n---\nText";
    expect(read("x.md", head)).toEqual({ ok: true, title: "Mein Titel", prompt: "Text" });
    expect(title("---\ntitle: 'Peter''s Brief'\n---\nText")).toBe("Peter's Brief");
    expect(title('---\ntitle: "A \\"b\\"" # Notiz\n---\nText')).toBe('A "b"');
  });

  it("liest mehrzeilige Systemnachrichten", () => {
    expect(prompt("---\nsystem: |\n  Zeile 1\n    tiefer\n\n  Zeile 2\ntitle: T\n---\nText")).toBe(
      "Zeile 1\n  tiefer\n\nZeile 2\n\nText"
    );
    expect(prompt("---\nsystem: >-\n  Zeile 1\n  Zeile 2\n---\nText")).toBe("Zeile 1 Zeile 2\n\nText");
  });

  it("wandelt ohne Liste jede Variable um, mit Liste nur die genannten", () => {
    expect(prompt("---\ntitle: T\n---\n{{ name }} {{x}} {{user_name}}")).toBe("[name] {{x}} [user_name]");
    for (const list of ["variables: [name]", "variables:\n  - name", "variables:\n- name: name\n  default: y"]) {
      expect(prompt(`---\n${list}\n---\n{{name}} {{user_name}}`), list).toBe("[name] {{user_name}}");
    }
    expect(prompt("---\nvariables: []\n---\n{{name}}")).toBe("{{name}}");
  });

  it("nimmt eine Beschreibung nur, wenn sie zum Namen gehört", () => {
    const file = (description: string) => `---\nvariables:\n  - name: ort\n    description: ${description}\n---\n{{ort}}`;
    expect(prompt(file("Ort"))).toBe("[Ort]");
    expect(prompt(file("Wo der Brief hingeht"))).toBe("[ort]");
  });

  it.each([
    ["ohne Kopf", "Nur Text"],
    ["ohne Ende", "---\ntitle: T\nText"],
    ["offene Anführungszeichen", '---\ntitle: "offen\n---\nText'],
    ["ungültige Zeile", "---\ntitle: T\nkein Schlüssel\n---\nText"],
    ["Titel als Liste", "---\ntitle:\n  - a\n---\nText"],
  ])("meldet einen kaputten Kopf: %s", (_name, text) => {
    expect(read("x.prompt.md", text)).toEqual({ ok: false, reason: "header" });
  });
});

describe("Dateien ohne Kopf", () => {
  it("nimmt die ganze Datei, der Titel kommt aus der ersten Zeile oder dem Dateinamen", () => {
    expect(read("a.txt", "\uFEFF\r\n# Mein Brief\r\n\r\nAn {{name}}\r\n")).toEqual({
      ok: true,
      title: "Mein Brief",
      prompt: "# Mein Brief\n\nAn {{name}}",
    });
    // The first line consists only of its marker.
    expect(title("- - \nText", "brief-an_den-Vermieter.MD")).toBe("-");
    expect(title("# #  ", "notiz.txt")).toBe("#");
  });

  it("hält eine Trennlinie am Anfang nicht für einen Kopf", () => {
    expect(prompt("---\nEin Absatz.\n---\nNoch einer.", "a.md")).toBe("---\nEin Absatz.\n---\nNoch einer.");
    expect(prompt("---\ntitle: T\nText", "a.md")).toBe("header");
  });

  it("entfernt die KI-Kennzeichnung eines heruntergeladenen Textes", () => {
    expect(read("prompt-1.md", markAiMarkdown("Schreib."))).toEqual({ ok: true, title: "Schreib.", prompt: "Schreib." });
    expect(prompt(markAiMarkdown(""), "a.md")).toBe("empty");
  });
});

describe("Grenzen", () => {
  it("prüft Endung und Grösse vor dem Lesen", () => {
    for (const name of ["a.prompt.md", "a.MD", "a.txt"]) expect(rejectBeforeReading({ name, size: 1 }), name).toBeNull();
    for (const name of ["a.pdf", "a", "a.md.exe", "md"]) expect(rejectBeforeReading({ name, size: 1 }), name).toBe("type");
    expect(rejectBeforeReading({ name: "a.md", size: MAX_IMPORT_BYTES })).toBeNull();
    expect(rejectBeforeReading({ name: "a.md", size: MAX_IMPORT_BYTES + 1 })).toBe("fileSize");
    expect(rejectBeforeReading({ name: "a.md", size: 0 })).toBe("empty");
  });

  it("lehnt ab, was kein Text ist", () => {
    for (const bytes of [[0x89, 0x50, 0x4e, 0x47], [0xff, 0xfe, 0x41, 0x00], [0x41, 0x00, 0x42]]) {
      expect(importPromptFile("a.txt", new Uint8Array(bytes), "E")).toEqual({ ok: false, reason: "notText" });
    }
  });

  it("lehnt Leeres ab, auch einen Kopf ohne Text", () => {
    for (const text of [" \n\t\n", "---\ntitle: T\n---\n\n"]) expect(prompt(text, "a.md")).toBe("empty");
  });

  it("nimmt genau so viel Text wie der Editor und kürzt nie still", () => {
    const longest = "ä".repeat(MAX_ASSISTANT_MESSAGE_CHARS);
    expect(new TextEncoder().encode(longest).length).toBeLessThan(MAX_IMPORT_BYTES);
    expect(prompt(longest, "a.txt")).toBe(longest);
    expect(prompt(`${longest}ä`, "a.txt")).toBe("tooLong");
  });

  it("hält den Titel in einer Zeile und in der Länge", () => {
    expect(title('---\ntitle: "a\\n  b"\n---\nText')).toBe("a b");
    expect(title(`---\ntitle: ${"x".repeat(TITLE_MAX)}\n---\nText`)).toBe("x".repeat(TITLE_MAX));
    const cut = title(`---\ntitle: ${"x".repeat(TITLE_MAX + 1)}\n---\nText`);
    expect(cut).toHaveLength(TITLE_MAX);
    expect(cut.endsWith("…")).toBe(true);
  });
});
