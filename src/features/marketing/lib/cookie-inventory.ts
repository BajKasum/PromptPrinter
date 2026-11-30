/**
 * Alles, was PromptPrinter selbst im Browser speichert. Quelle für die Seite
 * /cookies und für den Guard `tests/guards/cookie-inventory.test.ts`, der
 * scheitert, sobald der Code ein Cookie oder einen localStorage-Schlüssel
 * schreibt, der hier nicht steht.
 *
 * Der Guard ist der Grund, warum das eine Datei ist und kein Fliesstext in der
 * Seite: eine Cookie-Richtlinie, die ein neues Cookie verschweigt, ist nach
 * Art. 45c FMG eine unvollständige Information, und das fällt niemandem auf,
 * bis es jemand im Browser nachzählt.
 *
 * Stand 28.09.2026, gegen den Code und die Live-Seite geprüft: öffentliche
 * Seiten setzen für nicht angemeldete Besucher gar nichts (auch kein
 * localStorage), die Einträge unten entstehen erst in der App bzw. beim
 * Anmelden.
 */
export type StorageEntry = {
  /** Name, wie ihn der Browser in den Entwicklerwerkzeugen zeigt. */
  name: string;
  kind: "Cookie" | "Local storage (localStorage)";
  /** Wer den Eintrag setzt. */
  setBy: string;
  purpose: string;
  /** Wann der Eintrag überhaupt entsteht. */
  when: string;
  duration: string;
};

export const FIRST_PARTY_STORAGE: StorageEntry[] = [
  {
    // Name kommt von @supabase/ssr: `sb-<Projekt-Referenz>-auth-token`, bei
    // grossen Sitzungen in `.0`, `.1` … aufgeteilt. maxAge ist der
    // Bibliotheks-Standard (400 Tage), siehe server/supabase/cookie-options.ts.
    name: "sb-…-auth-token",
    kind: "Cookie",
    setBy: "PromptPrinter, through our sign-in service Supabase",
    purpose:
      "Keeps you signed in. Without this cookie, the app would forget who you are with every click.",
    when: "After you sign in.",
    duration:
      "Until you sign out, at most 400 days. For large sessions, it is split into several parts ending in .0, .1 and so on.",
  },
  {
    // PKCE: supabase-js legt `${storageKey}-code-verifier` an und entfernt es
    // beim Code-Tausch in /auth/callback wieder.
    name: "sb-…-auth-token-code-verifier",
    kind: "Cookie",
    setBy: "PromptPrinter, through our sign-in service Supabase",
    purpose:
      "A security value that prevents an intercepted sign-in or confirmation link from being used by someone else.",
    when: "While you sign in through Google or GitHub, and with links from our emails, for example to confirm your account or reset your password.",
    duration: "Deleted as soon as the sign-in is complete.",
  },
  {
    name: "pp-sidebar",
    kind: "Cookie",
    setBy: "PromptPrinter",
    purpose:
      "Remembers whether you have expanded or collapsed the sidebar. Contains only the digit 0 or 1.",
    when: "Only once you expand or collapse the sidebar in the app.",
    duration: "1 year.",
  },
  {
    name: "pp-sidebar-width",
    kind: "Cookie",
    setBy: "PromptPrinter",
    purpose: "Remembers how wide you have dragged the sidebar. Contains only a number of pixels.",
    when: "Only once you change the width of the sidebar in the app.",
    duration: "1 year.",
  },
  {
    // shared/i18n/locales.ts (LOCALE_COOKIE). Gesetzt von der Sprachwahl
    // (use-change-locale.ts) und, auf einem neuen Gerät, vom I18nProvider,
    // wenn die Sprache aus dem Profil kam.
    name: "pp-locale",
    kind: "Cookie",
    setBy: "PromptPrinter",
    purpose:
      "Remembers the language you have chosen for the app. Contains only a language code such as de or en.",
    when: "Only once you choose a language in the app, or the first time you open it on a new device if a language is already saved in your account.",
    duration: "1 year.",
  },
  {
    // features/chat/hooks/use-voice-consent.ts. Der Wert ist die Fassung des
    // Hinweises, damit ein geänderter Hinweis neu gefragt wird.
    name: "pp-voice-consent",
    kind: "Local storage (localStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Remembers that you have agreed to the notice about your browser's speech recognition. Contains only the date of the notice's version and is never sent to us.",
    when: "Only once you open voice mode in the chat and click “I agree”.",
    duration: "Until you withdraw your consent in voice mode or delete the entry in your browser.",
  },
  {
    // next-themes' Standard-storageKey, (app)/layout.tsx setzt keinen eigenen.
    name: "theme",
    kind: "Local storage (localStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Remembers whether the app should appear light, dark or matching your system. Never sent to us.",
    when: "Only once you choose a colour scheme in the app.",
    duration: "Until you delete it in your browser.",
  },
];
