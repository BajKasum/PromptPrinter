/**
 * Everything PromptPrinter itself stores in the browser. Source for the /cookies page and for the guard
 * `tests/guards/cookie-inventory.test.ts`, which fails as soon as the code writes a cookie or a localStorage key that isn't listed
 * here.
 *
 * The guard is the reason this is a file and not running text in the page: a cookie policy that omits a new cookie is incomplete
 * information under Art. 45c FMG, and nobody notices until someone counts in the browser.
 *
 * Checked against the code and the live site: public pages set nothing at all for signed-out visitors (not even localStorage), the
 * entries below only arise in the app or on sign-in.
 */
export type StorageEntry = {
  /** Name as the browser shows it in the developer tools. */
  name: string;
  kind: "Cookie" | "Local storage (localStorage)" | "Session storage (sessionStorage)";
  /** Who sets the entry. */
  setBy: string;
  purpose: string;
  /** When the entry arises at all. */
  when: string;
  duration: string;
};

export const FIRST_PARTY_STORAGE: StorageEntry[] = [
  {
    // Name comes from @supabase/ssr: `sb-<project reference>-auth-token`, split into `.0`, `.1` … for large sessions. maxAge is the
    // library default (400 days), see server/supabase/cookie-options.ts.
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
    // PKCE: supabase-js creates `${storageKey}-code-verifier` and removes it again on the code exchange in /auth/callback.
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
    // shared/i18n/locales.ts (LOCALE_COOKIE). Set by the language choice (use-change-locale.ts) and, on a new device, by the I18nProvider
    // when the language came from the profile.
    name: "pp-locale",
    kind: "Cookie",
    setBy: "PromptPrinter",
    purpose:
      "Remembers the language you have chosen for the app. Contains only a language code such as de or en.",
    when: "Only once you choose a language in the app, or the first time you open it on a new device if a language is already saved in your account.",
    duration: "1 year.",
  },
  {
    // features/chat/hooks/use-voice-consent.ts. The value is the version of the notice, so a changed notice is asked again.
    name: "pp-voice-consent",
    kind: "Local storage (localStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Remembers that you have agreed to the notice about your browser's speech recognition. Contains only the date of the notice's version and is never sent to us.",
    when: "Only once you open voice mode in the chat and click “I agree”.",
    duration: "Until you withdraw your consent in voice mode or delete the entry in your browser.",
  },
  {
    // shared/lib/chat-drafts.ts. The name ends in the account's id, so that another account in the same browser never sees the drafts.
    name: "pp-chat-drafts:…",
    kind: "Local storage (localStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Keeps text you have typed in a chat but not sent yet, so that it is still there when you come back. Contains only the text, the time and which chat it belongs to, at most 20 drafts. Never sent to us until you send the message.",
    when: "Only once you type in a chat in the app.",
    duration:
      "Until you send the message, empty the input box, delete the chat or sign out. Drafts older than 7 days are removed the next time you open the app.",
  },
  {
    // shared/lib/idea-handoff.ts
    name: "pp-idea",
    kind: "Session storage (sessionStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Keeps a text that a link brought along for a new chat while you sign in, so that it is in the input box afterwards. Contains only the text and the time, is visible only in this tab and is never sent to us until you send the message.",
    when: "Only if you open a link with a text for a new chat while you are signed out.",
    duration: "Until the new chat opens, you sign out or close the tab. After one hour it is no longer used.",
  },
  {
    // next-themes' default storageKey, (app)/layout.tsx sets none of its own.
    name: "theme",
    kind: "Local storage (localStorage)",
    setBy: "PromptPrinter",
    purpose:
      "Remembers whether the app should appear light, dark or matching your system. Never sent to us.",
    when: "Only once you choose a colour scheme in the app.",
    duration: "Until you delete it in your browser.",
  },
];
