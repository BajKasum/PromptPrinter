const ENGLISH_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Ein britisch ausgeschriebenes Datum ("25 November 2026", wie `LEGAL.lastUpdated`) als ISO-Datum (JJJJ-MM-TT);
 * `undefined`, wenn das Format nicht passt, statt eines falschen Datums.
 */
export function isoFromEnglishDate(text: string): string | undefined {
  const match = /^(\d{1,2}) (\p{L}+) (\d{4})$/u.exec(text.trim());
  const month = match ? ENGLISH_MONTHS.indexOf(match[2]) + 1 : 0;
  const day = match ? Number(match[1]) : 0;
  const year = match ? Number(match[3]) : 0;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
  if (!match || month === 0 || day < 1 || day > daysInMonth) return undefined;
  return `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}
