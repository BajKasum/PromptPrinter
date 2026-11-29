// NICHT nach (auth) verschieben: (auth) ist eine Route-Group und verschwindet aus dem Pfad, `auth/` hier ist ein
// echtes URL-Segment. Die volle Adresse /auth/callback steht in den Redirect-URLs im Supabase-Dashboard und in den
// Mail-Vorlagen; sie zu ändern bricht die Anmeldung über Google und GitHub und die Links der Mails, und zwar erst in
// Produktion, weil lokal andere Adressen gelten.
import { NextResponse } from "next/server";
import { createClient } from "@/server/supabase/server";
import { safeNextPath, siteUrl } from "@/shared/lib/site-url";

/**
 * Die Arten der Mail-Vorlagen (supabase/templates/), deren Links hier eingelöst werden. Der E-Mail-Wechsel
 * (`email_change`) fehlt bewusst: die App bietet keinen an, und was niemand anfordert, wird auch nicht eingelöst. Wer
 * einen Wechsel einbaut, nimmt die Art hier auf.
 */
const MAIL_TYPES = ["recovery", "signup", "invite"] as const;
const isMailType = (type: string): type is (typeof MAIL_TYPES)[number] =>
  (MAIL_TYPES as readonly string[]).includes(type);

const failed = () => NextResponse.redirect(siteUrl("/login?error=auth_callback_failed"));

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHashes = url.searchParams.getAll("token_hash");
  const types = url.searchParams.getAll("type");

  // Nur ein Pfad der App, nie eine fremde Adresse; dieselbe Prüfung wie im Anmeldeformular (safeNextPath).
  const next = safeNextPath(url.searchParams.get("next"));

  // Scheitert die Anmeldung bei Google oder GitHub, hängt Supabase `error` an diese Adresse statt eines `code`. Das
  // bekommt eine eigene Meldung: `access_denied` ist der Standard, wenn man selbst abbricht (RFC 6749 §4.1.2.1),
  // alles andere ein Fehler beim Anbieter. Eine Meldung über einen abgelaufenen Mail-Link passte dazu nicht.
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    const reason = oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return NextResponse.redirect(siteUrl(`/login?error=${reason}`));
  }

  // Unsere Vorlagen setzen token_hash und type je einmal. Ein Link, der eines mehrfach trägt, stellt ein fremdes
  // Token vor das echte und meldete in einem anderen Konto an (Anmelde-CSRF): nichts davon wird eingelöst.
  if (tokenHashes.length > 1 || types.length > 1) return failed();
  const [tokenHash] = tokenHashes;
  const [type] = types;

  const supabase = await createClient();

  // Der Weg der Mail-Links: Die Vorlage übergibt token_hash und type, der Server löst sie ein. Das braucht keinen
  // PKCE-Cookie, der Link geht also auch in einem anderen Browser, und token_hash steht in der Query, wo der Server ihn
  // lesen kann (anders als ein #access_token im Fragment).
  if (tokenHash && type) {
    if (!isMailType(type)) return failed();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    // Ein Reset-Link führt immer auf "Neues Passwort", gleich was `next` sagt: dort steht, für welches Konto.
    if (!error) return NextResponse.redirect(siteUrl(type === "recovery" ? "/reset-password/update" : next));
  } else if (code) {
    // Der PKCE-Weg: Anmeldung über Google und GitHub und Links mit `code`.
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(siteUrl(next));
  }

  return failed();
}
