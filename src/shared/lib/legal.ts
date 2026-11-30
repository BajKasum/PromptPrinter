/**
 * Zentrale Betreiber- und Rechtsangaben für Impressum, Datenschutz und AGB, dazu für Kontaktseite, Hilfe und
 * `llms.txt`. Alle Seiten sind englisch, die Werte also auch.
 *
 * Es stehen keine Platzhalter drin, und das hält `legal.test.ts` fest: diese Werte werden IN DEN RECHTSTEXTEN
 * GERENDERT, ein `[PLATZHALTER]` stünde also wörtlich auf einer öffentlichen Seite und machte die Angabe
 * rechtlich wertlos, statt nur unschön auszusehen.
 */
export const LEGAL = {
  /** Vollständiger Name oder Firma des Betreibers. */
  operator: "Kasum Bajrami",
  street: "Riehenstrasse 80",
  postalCity: "4058 Basel",
  country: "Switzerland",
  /** Kontakt-E-Mail für Nutzer- und Datenschutzanfragen. */
  email: "kasumbajrami7@gmail.com",
  /** Optional: Handelsregister-/UID-Nummer. Leer lassen ⇒ Zeile entfällt. */
  companyId: "",
  /** Region, in der Supabase die Daten speichert: das Projekt liegt in `eu-west-1`, also AWS Irland. */
  dataRegion: "EU (Ireland)",
  /** Anbieter, der die App hostet. */
  appHost: "Vercel Inc., USA",
  /** Gerichtsstand für die AGB. */
  jurisdiction: "Basel-Stadt",
  /**
   * Letzte Aktualisierung der Rechtstexte (gilt für alle fünf gemeinsam, inkl. /cookies und /acceptable-use),
   * britisch geschrieben wie die Seiten. Die Sitemap liest das Datum über `isoFromEnglishDate`
   * (shared/lib/english-date.ts), ein anderes Format bricht den Test der Sitemap.
   */
  lastUpdated: "30 November 2026",
} as const;
