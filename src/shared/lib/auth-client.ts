import { readJson, readProblem } from "@/shared/lib/read-problem";

/**
 * Der Weg der Anmeldeseiten zu POST /api/auth: Anmelden, Registrieren, Bestätigung erneut senden, Passwort-Reset.
 *
 * Die Formulare sprechen nicht selbst mit Supabase: die Route löst das Turnstile-Token in derselben Anfrage ein, die
 * die Aktion ausführt (app/api/auth/route.ts sagt, warum genau diese Reihenfolge zählt). Der Aufruf steht an einer
 * Stelle, damit die drei Formulare eine Antwort gleich lesen.
 */

export type AuthActionRequest =
  | { action: "sign-in"; email: string; password: string }
  | { action: "sign-up"; email: string; password: string; next?: string }
  | { action: "resend"; email: string; next?: string }
  | { action: "reset-password"; email: string };

export type AuthActionResult =
  /** `session` zählt nur beim Registrieren: false heisst, die Bestätigungsmail ist unterwegs. `mfaRequired`: nur beim Anmelden. */
  | { ok: true; session: boolean; mfaRequired?: boolean }
  | { ok: false; message: string; captchaFailed: boolean };

const UNKNOWN_ERROR = "Unknown error. Please try again.";

export async function postAuthAction(
  request: AuthActionRequest,
  turnstileToken: string | null
): Promise<AuthActionResult> {
  let res: Response;
  try {
    res = await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...request, turnstileToken: turnstileToken ?? undefined }),
    });
  } catch {
    // Offline, DNS, abgebrochene Verbindung: nie ein abgelehntes Passwort, deshalb ein eigener Text statt einer
    // Meldung des Servers.
    return {
      ok: false,
      message: "Can't reach the server. Please check your connection and try again.",
      captchaFailed: false,
    };
  }

  if (!res.ok) {
    const problem = await readProblem(res, UNKNOWN_ERROR);
    return { ok: false, message: problem.message, captchaFailed: problem.kind === "captcha" };
  }

  // Erfolg meldet die Route als JSON mit `ok: true`. Ein Status 2xx allein reicht nicht: die Anmeldeseite eines WLANs
  // oder ein Proxy antwortet auch mit 200, aber mit einer HTML-Seite, und die Aktion ist nie geschehen.
  const payload = await readJson<{ ok?: unknown; session?: boolean; mfaRequired?: boolean }>(res);
  if (payload?.ok !== true) return { ok: false, message: UNKNOWN_ERROR, captchaFailed: false };

  // `session` nennt die Route nur beim Registrieren. Fehlt es, gilt true: für jede andere Aktion heisst das "weiter".
  return { ok: true, session: payload.session ?? true, mfaRequired: payload.mfaRequired === true };
}
