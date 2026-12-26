import { cutText } from "@/shared/lib/storable-text";

// File names from titles people type: letters, digits and the separator, in any script, umlauts written out.

const GERMAN_LETTERS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss", Ä: "Ae", Ö: "Oe", Ü: "Ue" };

export function slug(text: string, separator: string): string {
  return text
    .replace(/[äöüßÄÖÜ]/g, (c) => GERMAN_LETTERS[c])
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, separator)
    .replace(new RegExp(`^${separator}+|${separator}+$`, "g"), "");
}

/** The part before the ending, at most 60 characters long, or `fallback` for a title without a letter or digit. */
export function fileBaseName(title: string, fallback: string): string {
  return cutText(slug(title, "-"), 60).replace(/-+$/, "") || fallback;
}
