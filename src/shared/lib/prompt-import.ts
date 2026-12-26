import { AI_GENERATED_MARKER } from "@/shared/lib/ai-marker";
import { MAX_ASSISTANT_MESSAGE_CHARS } from "@/shared/lib/chat-limits";
import { findPlaceholders } from "@/shared/lib/placeholders";
import { variableName } from "@/shared/lib/prompt-export";
import { derivePromptTitle, shortTitle } from "@/shared/lib/saved-prompts";
import { storableText } from "@/shared/lib/storable-text";

// A prompt from a file: the way back from exportPromptFile (prompt-export.ts), and plain `.md` and `.txt` files. Pure, without
// network; the text is only ever text, nothing in it is run or rendered.
//
// The header is read without a YAML package, because only `title`, `system` and `variables` matter: quoted and plain values, block
// texts (`|`, `>`) and simple lists. Other keys are skipped. What can't be read safely counts as a broken header, never as empty.

export type ImportFailure =
  /** Not a .prompt.md, .md or .txt file. */
  | "type"
  | "fileSize"
  /** Not UTF-8 text. */
  | "notText"
  | "empty"
  | "header"
  /** Longer than a saved prompt may be. */
  | "tooLong";

export type ImportedPrompt = { ok: true; title: string; prompt: string } | { ok: false; reason: ImportFailure };

/** Checked before the file is read. Far above the longest prompt in UTF-8 (three bytes per character) together with its header. */
export const MAX_IMPORT_BYTES = 256 * 1024;

const EXTENSION = /(?:\.prompt)?\.(?:md|txt)$/i;

/** What speaks against a file before its content is read, or null. */
export function rejectBeforeReading(file: { name: string; size: number }): ImportFailure | null {
  if (!EXTENSION.test(file.name)) return "type";
  if (file.size > MAX_IMPORT_BYTES) return "fileSize";
  return file.size === 0 ? "empty" : null;
}

/** The bytes as text, or null if they aren't UTF-8 text. A byte order mark falls away. */
function decode(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text.includes("\u0000") ? null : text;
  } catch {
    return null;
  }
}

type Header = { title: string; system: string; variables: Map<string, string> | null };

const KEY_LINE = /^([\w-]+)[ \t]*:(?:[ \t]+(.*))?$/;
const JSON_TEXT = /^("[^"\\]*(?:\\.[^"\\]*)*")[ \t]*(?:#.*)?$/;
const SINGLE_QUOTED = /^'((?:[^']|'')*)'[ \t]*(?:#.*)?$/;

/** A value on one line, or null if its quotation marks don't close. */
function scalar(raw: string): string | null {
  const text = raw.trim();
  if (text.startsWith('"')) {
    const quoted = JSON_TEXT.exec(text);
    if (!quoted) return null;
    try {
      return JSON.parse(quoted[1]) as string;
    } catch {
      return null;
    }
  }
  if (text.startsWith("'")) return SINGLE_QUOTED.exec(text)?.[1].replaceAll("''", "'") ?? null;
  return text.replace(/(?:^|[ \t])#.*$/, "").trim();
}

/** The value of `title` or `system`: on the line of its key, or as a block text below it. */
function textValue(raw: string, below: string[]): string | null {
  const block = /^([|>])[-+\d]*[ \t]*(?:#.*)?$/.exec(raw.trim());
  if (!block) return below.some((line) => line.trim()) ? null : scalar(raw);
  const indents = below.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length);
  const indent = Math.min(...indents, Infinity);
  const text = below.map((line) => line.slice(indent)).join("\n").trim();
  // In a folded text a single line break is a space, a blank line a line break.
  return block[1] === "|" ? text : text.replace(/\n+/g, (breaks) => (breaks.length === 1 ? " " : breaks.slice(1)));
}

/** Name and description of every variable, or null if the list has another shape: then it restricts nothing. */
function variableList(raw: string, below: string[]): Map<string, string> | null {
  const flow = /^\[(.*)\][ \t]*(?:#.*)?$/.exec(raw.trim());
  if (flow) return new Map(flow[1].split(",").flatMap((item): [string, string][] => (scalar(item) ? [[scalar(item)!, ""]] : [])));
  const list = new Map<string, string>();
  let current = "";
  for (const line of below) {
    const item = /^[ \t]*-[ \t]+(.*)$/.exec(line);
    const field = KEY_LINE.exec((item ? item[1] : line).trim());
    const value = field ? scalar(field[2] ?? "") : item && scalar(item[1]);
    if (!value) continue;
    if (item && (!field || field[1] === "name")) list.set((current = value), "");
    else if (field?.[1] === "description" && current) list.set(current, value);
  }
  return list.size > 0 ? list : null;
}

/** The header's lines, or null if one of them can't be read. */
function readHeader(lines: string[]): Header | null {
  const header: Header = { title: "", system: "", variables: null };
  for (let i = 0; i < lines.length; ) {
    const line = lines[i++];
    if (!line.trim() || line.startsWith("#")) continue;
    const entry = KEY_LINE.exec(line.trimEnd());
    if (!entry) return null;
    const start = i;
    while (i < lines.length && (/^(?:[ \t]|-[ \t])/.test(lines[i]) || !lines[i].trim())) i++;
    const [, key, raw = ""] = entry;
    const below = lines.slice(start, i);
    if (key === "variables") header.variables = variableList(raw, below);
    if (key !== "title" && key !== "system") continue;
    const value = textValue(raw, below);
    if (value === null) return null;
    header[key] = value;
  }
  return header;
}

/**
 * Splits a file into header and text. `"broken"`: a header begins but doesn't end or can't be read. Without one the whole file is
 * the text; a `.md` file that merely opens with a horizontal line has none.
 */
function splitHeader(text: string, expected: boolean): { header: Header | null; body: string } | "broken" {
  const lines = text.split("\n");
  if (lines[0].trimEnd() !== "---") return expected ? "broken" : { header: null, body: text };
  const first = lines.slice(1).find((line) => line.trim() && !line.startsWith("#"));
  if (!expected && !(first && KEY_LINE.test(first.trimEnd()))) return { header: null, body: text };
  const end = lines.findIndex((line, i) => i > 0 && line.trimEnd() === "---");
  const header = end < 0 ? null : readHeader(lines.slice(1, end));
  return header ? { header, body: lines.slice(end + 1).join("\n") } : "broken";
}

const isPlaceholder = (label: string) => findPlaceholders(`[${label}]`).length === 1;

/**
 * `{{name}}` back to square brackets. The export keeps the original wording as the variable's description; one that doesn't belong
 * to the name (from another tool) is ignored. A header that lists its variables means only those, any other braces are text.
 */
function restorePlaceholders(text: string, variables: Header["variables"]): string {
  return text.replace(/\{\{[ \t]*([\p{L}\p{N}_.-]+)[ \t]*\}\}/gu, (braces, name: string) => {
    if (variables && !variables.has(name)) return braces;
    const description = variables?.get(name) ?? "";
    const base = description && variableName(description);
    const exported = base === name || (base && name.startsWith(`${base}_`) && /^\d+$/.test(name.slice(base.length + 1)));
    const label = exported && isPlaceholder(description) ? description : name;
    return isPlaceholder(label) ? `[${label}]` : braces;
  });
}

const nameWithoutExtension = (name: string) => name.replace(EXTENSION, "").replace(/[-_\s]+/g, " ").trim();

/**
 * Title and text of a prompt file. A `system` message goes in front of the prompt as its first paragraph, where the export took it
 * from. The title comes from the header, otherwise from the first line, and from the file name if that yields nothing.
 */
export function importPromptFile(fileName: string, bytes: Uint8Array, fallbackTitle: string): ImportedPrompt {
  const decoded = decode(bytes);
  if (decoded === null) return { ok: false, reason: "notText" };
  let text = decoded.replace(/\r\n?/g, "\n").trim();
  if (!text) return { ok: false, reason: "empty" };
  // The app's own mark on a downloaded reply is no part of the prompt.
  if (text.startsWith(AI_GENERATED_MARKER)) text = text.slice(AI_GENERATED_MARKER.length).trim();

  const parts = splitHeader(text, /\.prompt\.md$/i.test(fileName));
  if (parts === "broken") return { ok: false, reason: "header" };
  const { header, body } = parts;
  const joined = [header?.system ?? "", body].map((part) => part.trim()).filter(Boolean).join("\n\n");
  const prompt = storableText(header ? restorePlaceholders(joined, header.variables) : joined);
  if (!prompt) return { ok: false, reason: "empty" };
  if (prompt.length > MAX_ASSISTANT_MESSAGE_CHARS) return { ok: false, reason: "tooLong" };

  const given = storableText(header?.title ?? "").replace(/\s+/g, " ").trim();
  const title = given ? shortTitle(given) : derivePromptTitle(prompt, shortTitle(nameWithoutExtension(fileName)) || fallbackTitle);
  return { ok: true, title, prompt };
}
