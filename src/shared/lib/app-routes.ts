// Die Routenlisten der Zugangsregel, an EINER Stelle: die Pfade der eingeloggten
// App (APP_PREFIXES) und alles, was ein abgemeldeter Besucher erreichen darf
// (PUBLIC_PREFIXES, PUBLIC_EXACT). Wer eine Seite hinzufügt, trägt sie hier ein.
//
// Drei Stellen müssen dieselbe Antwort auf "gehört dieser Pfad zur App?"
// geben: die Login-Umleitung (server/supabase/middleware.ts), die CSP-Wahl in src/proxy.ts
// (Nonce-Policy nur für die App) und robots.ts (nicht crawlen). Vorher trug
// robots.ts eine eigene Kopie der Liste, und die Login-Umleitung kam ganz ohne aus,
// weil sie alles Unbekannte auf /login schickte. Das war für Suchmaschinen
// falsch: eine tote Adresse antwortete mit 307 auf eine Seite mit Status 200,
// nie mit 404.
//
// Dass die Listen vollständig sind, prüft tests/guards/route-access.test.ts
// gegen die Ordner unter src/app. Ein neuer Ordner ohne Eintrag hier lässt den
// Test scheitern, statt still nur noch vom (app)-Layout bewacht zu werden (App)
// oder abgemeldet mit 404 zu antworten (öffentlich).
export const APP_PREFIXES = [
  "/chats",
  "/projects",
  "/prompts",
  "/settings",
  "/usage",
  // Bestätigung der Terminal-Anmeldung (api/cli), eingeloggt und ohne Link-Code.
  "/cli",
  // Leitet seit 2026-09-29 per next.config.ts auf /usage um und erreicht den
  // Proxy deshalb nie. Bleibt gelistet, damit robots.txt die alte Adresse
  // weiter ausschliesst.
  "/admin",
] as const;

// Everything a signed-out visitor may reach. Anything not listed needs a
// session (Security-Audit finding M-7).
//
// This used to be the other way round — an allowlist of PROTECTED prefixes —
// which is a hand-maintained duplicate of the route tree, and it had already
// drifted: /prompts was added without being listed, so it was guarded only by
// the (app) layout's own check, one layer later than intended. Inverting the
// default means the failure mode of forgetting an entry flips from "new page is
// unguarded" to "new public page answers 404 while signed out", which is
// visible the first time anyone opens it instead of silent. Only the app's own
// paths (APP_PREFIXES above) redirect to /login; see updateSession in
// server/supabase/middleware.ts.
export const PUBLIC_PREFIXES = [
  "/login",
  "/signup",
  "/reset-password",
  "/auth", // the OAuth/email callback completes the session, so it can't need one
  // No "/features": next.config.ts redirects it to /#features, and
  // next.config redirects resolve before the proxy runs, so the path never
  // reaches this check.
  "/open-source", // kostenlos und Open Source: die Demo, selbst betreiben, die Lizenz
  "/skill", // der Skill /pp zum Herunterladen
  "/terminal", // die Terminal-App, im Header "CLI" (/cli ist die Bestätigung der Geräte-Anmeldung)
  "/mcp", // der MCP-Server der Terminal-App
  "/shared", // ein per Link geteilter Prompt (server/prompt-share.ts), noindex
  "/docs",
  "/terms",
  "/cookies",
  "/acceptable-use",
  "/privacy",
  "/legal-notice",
  "/contact",
  "/about",
  "/compare",
  "/tasks", // Was eine KI für eine Aufgabe wissen muss, je Aufgabe eine Seite (features/marketing/lib/task-guides.ts)
  "/prompt-engineering", // die Prompting-Anleitung (features/marketing/lib/guide-nav.ts)
  "/fonts", // the PDF export's font (features/prompts/lib/pdf-export.ts); the proxy's matcher only skips images
] as const;

// Metadata routes Next serves from the app directory. Exact matches only, so
// they can't shadow a real page.
export const PUBLIC_EXACT = [
  "/",
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
  // llms.txt (app/llms.txt/route.ts): without this, an anonymous request —
  // which is every AI crawler and every browser that never logged in — got
  // 307'd to /login instead of the file, silently defeating the whole point.
  "/llms.txt",
  // RFC 9116, der Kontakt für Sicherheitsmeldungen (app/.well-known/security.txt).
  "/.well-known/security.txt",
] as const;

export function isAppPath(pathname: string): boolean {
  return APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
