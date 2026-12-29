import type { BenchmarkTask } from "./tasks";

type Language = BenchmarkTask["language"];

// Words that are frequent in one of the five languages and no word in the others.
const WORDS: Record<Language, string> = {
  en: "the and your you with this that what which should would here for is are it how do want can",
  de: "der die das und ist nicht dein deine du dir mit für ein eine einen wie soll hier oder ich welche auf noch",
  fr: "le les et est pas ton ta tes tu avec pour une des du quel quelle voici je ce cette dans ou sur",
  it: "il gli e è non tuo tua che con per una del della quale ecco ti di sono vuoi questo hai lo",
  es: "el los las y es tu con para una del que cuál aquí te qué quieres este esta tienes lo por",
};
const SETS = Object.fromEntries(Object.entries(WORDS).map(([language, words]) => [language, new Set(words.split(" "))])) as Record<
  Language,
  Set<string>
>;

/** Too few hits, or a close second: the text does not say which language it is. */
const MIN_HITS = 4;
const MIN_LEAD = 1.5;

/** The language of Finn's own words, or null when the text is too short or mixed to tell. Quoted text and slots do not count. */
export function detectLanguage(text: string): Language | null {
  const words = text
    .replace(/"[^"\n]*"|„[^“\n]*“|«[^»\n]*»|\[[^\]\n]*\]|`[^`\n]*`/g, " ")
    .toLowerCase()
    .match(/\p{L}+/gu);
  if (!words) return null;
  const ranked = (Object.keys(SETS) as Language[])
    .map((language) => ({ language, hits: words.filter((word) => SETS[language].has(word)).length }))
    .sort((a, b) => b.hits - a.hits);
  const [first, second] = ranked;
  return first.hits >= MIN_HITS && first.hits >= second.hits * MIN_LEAD ? first.language : null;
}
