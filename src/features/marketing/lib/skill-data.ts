// Die Adressen und Texte der Seite /skill, an einer Stelle und gegen den Skill in skill/ gelesen (README,
// Skill 0.4.1 im Download). Die Messung des Skills steht in skill/README.md, nicht auf der Seite: sie führt
// direkt zum Download.

/** Der Quelltext des Skills in diesem Repo, für den Link "auf GitHub". */
export const SKILL_SOURCE_URL = "https://github.com/BajKasum/PromptPrinter/tree/main/skill";

/** Der Skill in der Fassung, die das ZIP trägt (Datei SKILL.md, Feld version). */
export const SKILL_VERSION = "0.4.1";

/** Der Name der Datei, auch in den Befehlen zum Vergleichen der Prüfsumme. */
export const SKILL_ZIP_FILENAME = `promptprinter-pp-${SKILL_VERSION}.zip`;

/**
 * Das ZIP liegt in public/skill/ und kommt von dieser Seite selbst: eine feste Datei, deren Bytes sich nie ändern,
 * anders als ein Archiv, das GitHub bei jeder Anfrage neu packt. Unter /skill, weil der Pfad schon öffentlich ist
 * (PUBLIC_PREFIXES in shared/lib/app-routes.ts); ein eigener Ordner wie /downloads leitete Besucher ohne Konto zur
 * Anmeldung.
 */
export const SKILL_ZIP_URL = `/skill/${SKILL_ZIP_FILENAME}`;

/**
 * SHA-256 der Datei unter SKILL_ZIP_URL. Version, Datei und Prüfsumme ändern sich nur zusammen; skill-data.test.ts
 * rechnet die Prüfsumme der Datei in public/ bei jedem Testlauf nach. Das ZIP ist der Ordner skill/ so, wie er im
 * Repo steht, gepackt mit (ohne core.autocrlf=false bekäme unter Windows jede Textdatei CRLF):
 *   git -c core.autocrlf=false archive --format=zip --prefix=promptprinter-pp-<Version>/ -o <Datei> HEAD:skill
 */
export const SKILL_ZIP_SHA256 = "25ee9101377a220e4548ae7ef97cf5cd8ad8280ba7c65608e66d92b4dbc01b52";

export const SKILL_CARDS = [
  {
    mascot: "researching",
    title: "It reads what's there",
    body: "The conversation, the Git state, your project's rule files and the files that matter for your task. It doesn't read files with secrets such as .env.",
  },
  {
    mascot: "delivering",
    title: "It writes a work order",
    body: "A finished work order for your agent, with the places that matter and the tests that go with it. If something is really unclear, it asks one question at most instead of guessing.",
  },
  {
    mascot: "waiting",
    title: "It waits for your yes",
    body: "It changes no file and runs nothing. You read the work order, and only after your yes does your agent get going.",
  },
] as const;

export const SKILL_INSTALL_STEPS = [
  {
    title: "Download",
    body: "Download the ZIP, compare it with the checksum above and unpack it. It is a fixed version: a cloned repository would have the current state, which the checksum doesn't cover.",
  },
  {
    title: "Install",
    body: "Start the installer in the unpacked folder (Node 22 or newer). It puts the skill into ~/.claude/skills/pp. You can also do it by hand: copy the pp/ folder there.",
    code: "node install.mjs",
  },
  {
    title: "Use it",
    body: "In Claude Code, type /pp and what should happen next.",
    code: "/pp Lock sign-in after five failed attempts",
  },
] as const;
