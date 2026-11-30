import type { Metadata } from "next";

const SITE_NAME = "PromptPrinter";

/** Die Karte aus src/app/opengraph-image.tsx, Grösse wie dort festgelegt. */
const SOCIAL_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "PromptPrinter, from your idea to the finished prompt",
};

/**
 * Die Metadaten einer öffentlichen Seite aus einer Hand.
 *
 * Next merged `alternates`, `openGraph` und `twitter` nicht pro Feld: was eine
 * Seite nicht selbst setzt, erbt sie als ganzes Objekt aus dem Root-Layout.
 * Das hat zweimal zu stillen Fehlern geführt:
 *
 * - Ohne eigenes `alternates` trug jede Unterseite das Canonical "/" und gab
 *   sich als Startseite aus (behoben am 28.09.2026, bei den Formularseiten am
 *   01.10.2026).
 * - Ohne eigenes `openGraph` zeigte jede geteilte Unterseite Titel,
 *   Beschreibung und `og:url` der Startseite. Ein Link auf /open-source in
 *   WhatsApp, Slack oder LinkedIn sah aus wie ein Link auf die Startseite.
 *
 * Deshalb setzt diese Funktion alle drei aus denselben drei Angaben.
 *
 * Das Vorschaubild muss dabei ausdrücklich mit: Next hängt das Bild aus
 * src/app/opengraph-image.tsx nur an das `openGraph` des Segments, in dem die
 * Datei liegt (das Root-Layout). Eine Seite mit eigenem `openGraph` ersetzt
 * dieses Objekt ganz und stünde ohne Bild da (am gebauten HTML gesehen).
 *
 * `path` ist relativ, `metadataBase` im Root-Layout macht daraus die
 * absolute Adresse.
 *
 * Eine Seite, die ihr eigenes Thema im Vorschaubild zeigt (Hilfe-Artikel,
 * Vergleiche), nennt es mit `image`. Ein Artikel nennt zusätzlich `article`:
 * dann ist `og:type` "article" und trägt dieselben Daten wie die Autorenzeile.
 */
export function pageMetadata({
  title,
  description,
  path,
  titleStandsAlone = false,
  image,
  article,
}: {
  /** Kurz, ohne Markenname: das Root-Layout hängt " · PromptPrinter" an. */
  title: string;
  description: string;
  /** Der Pfad der Seite, z. B. "/open-source". */
  path: string;
  /**
   * Für Titel, die den Markennamen schon enthalten ("PromptPrinter oder
   * Prompt-Vorlagen?"). Ohne das stünde er zweimal im Titel, einmal im Satz
   * und einmal als Anhang, und der Titel würde in der Suche abgeschnitten.
   */
  titleStandsAlone?: boolean;
  /** Das Vorschaubild dieser Seite statt der Karte der Startseite. */
  image?: { url: string; alt: string };
  /** Macht die Seite zu einem Artikel; Daten als ISO-Datum, `authors` als Adresse der Autorenseite. */
  article?: { publishedTime: string; modifiedTime: string; authors: string[] };
}): Metadata {
  const socialImage = image ? { ...SOCIAL_IMAGE, ...image } : SOCIAL_IMAGE;
  const socialTitle = titleStandsAlone ? title : `${title} · ${SITE_NAME}`;
  return {
    title: titleStandsAlone ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: socialTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      ...(article ? { type: "article" as const, ...article } : { type: "website" as const }),
      locale: "en_GB",
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [socialImage],
    },
  };
}
