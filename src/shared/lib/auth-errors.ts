import { PASSWORD_RULE_HINT } from "@/shared/lib/password";

// M-10 (Audit 06.09.2026): GoTrue drosselt Mail-Versand pro Adresse (60s
// zwischen zwei Anfragen) und meldet das NICHT mit dem Wort "rate limit",
// sondern als eigene, unbenannte Fehlerform: "For security purposes, you can
// only request this after 51 seconds." Das lief bisher unerkannt durch
// translateAuthError und erschien im rohen Wortlaut von GoTrue statt als
// eigener Satz.
const MAIL_COOLDOWN_PATTERN = /only request this after (\d+) seconds?/i;

/** True für GoTrues Mail-Versand-Drosselung, in jeder ihrer beiden Formen. */
export function isMailCooldownError(message: string): boolean {
  return message.toLowerCase().includes("rate limit") || MAIL_COOLDOWN_PATTERN.test(message);
}

/**
 * Übersetzt GoTrues Cooldown-Meldung, mit der genannten Wartezeit, wenn sie
 * sich extrahieren lässt (die Sekundenzahl steckt nur im "only request this
 * after N seconds"-Satz, nicht in der reinen "rate limit"-Form).
 */
export function mailCooldownMessage(message: string): string {
  const match = message.match(MAIL_COOLDOWN_PATTERN);
  // Nachtrag zu M-10 (Audit 06.09.2026, zweiter Durchgang): `seconds ? ... :
  // ...` liess eine (theoretische) "after 0 seconds"-Meldung als falsy
  // durchfallen und zeigte die generische Meldung statt "0 more seconds".
  const seconds = match ? Number(match[1]) : null;
  return seconds !== null
    ? `Please wait ${seconds} more seconds before you request another email.`
    : "Too many attempts, please wait a moment.";
}

/** Falsche Zugangsdaten: der eine Fehlschlag, der gegen das Konto zählt (server/security/sign-in-throttle.ts). */
export function isInvalidCredentialsError(message: string): boolean {
  return message.toLowerCase().includes("invalid login credentials");
}

/** Für alles, was unten nicht steht: fremder Wortlaut bleibt beim Server, er kann Internes nennen. */
export const UNKNOWN_AUTH_ERROR = "That didn't work just now, please try again.";

// Maps raw Supabase auth error messages to friendly English copy. Shared by the
// styled login experience and the signup form so the wording stays consistent.
export function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (isInvalidCredentialsError(message)) return "Wrong email or password";
  if (m.includes("email not confirmed"))
    return "Email not confirmed yet, please check your inbox";
  if (m.includes("user already registered"))
    return "This email is already registered, please sign in";
  if (m.includes("email address") && m.includes("invalid"))
    return "This email address isn't accepted";
  if (m.includes("password should be")) return `Password too weak (${PASSWORD_RULE_HINT.toLowerCase()})`;
  if (isMailCooldownError(message)) return mailCooldownMessage(message);
  return UNKNOWN_AUTH_ERROR;
}
