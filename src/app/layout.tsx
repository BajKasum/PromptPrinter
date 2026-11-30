import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MotionShell } from "@/shared/providers/motion-shell";
import { SiteSpeedInsights } from "@/shared/providers/site-speed-insights";
import { FreshDocumentForThirdParties } from "@/shared/providers/fresh-document-for-third-parties";
import { SITE_DESCRIPTION } from "@/shared/lib/site-description";
import { siteUrl } from "@/shared/lib/site-url";
import { siteVerification } from "@/shared/lib/site-verification";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

// metadataBase ist der Bezugspunkt, gegen den Next jede relative Adresse in den Metadaten auflöst, allen voran das
// OG-Bild. Sie kommt aus siteUrl() wie Sitemap und Auth-Redirects: mit einer fest eingetragenen Domain zeigte auf
// einer anderen Installation jede geteilte Vorschau dorthin.
const BASE_URL = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  // Ohne Canonical konkurrieren erreichbare Varianten derselben Seite
  // (Vercel-Preview-Domain, ?utm_-Parameter) im Index
  // miteinander. Pro Seite überschreibbar, hier die Wurzel als Standard.
  alternates: { canonical: "/" },
  // Inhaber-Nachweis für Search Console und Bing, nur wenn die Variablen
  // gesetzt sind (shared/lib/site-verification.ts).
  verification: siteVerification(),
  title: {
    default: "PromptPrinter, from your idea to the finished prompt",
    template: "%s · PromptPrinter",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "AI prompts",
    "prompt generator",
    "prompt engineering",
    "ChatGPT",
    "Claude",
    "Gemini",
  ],
  openGraph: {
    title: "PromptPrinter",
    description: "From your idea to the finished prompt.",
    url: BASE_URL,
    siteName: "PromptPrinter",
    type: "website",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "PromptPrinter",
    description: "From your idea to the finished prompt.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // QA finding K-1: asks Chrome/Android to resize the layout viewport itself
  // when the on-screen keyboard opens, instead of leaving it full-height and
  // just shrinking the visual viewport underneath — the mismatch that lets a
  // `sticky bottom-0` composer end up hidden behind the keyboard. iOS Safari
  // doesn't fully honor this the same way, that half is handled in
  // chat-composer.tsx via features/chat/hooks/use-visual-viewport-inset.ts instead.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e12" },
  ],
};

/**
 * Bewusst ohne `headers()` und ohne ThemeProvider (Planpunkt B-2).
 *
 * Hier stand bis 2026-08-04 ein `(await headers()).get("x-nonce")`, um
 * next-themes' Anti-Flash-Inline-Script durch die CSP zu bringen. Ein
 * `headers()`-Aufruf im Root-Layout macht aber **den gesamten Routenbaum**
 * dynamisch: alle 38 Routen wurden pro Aufruf serverseitig gerendert und mit
 * `Cache-Control: no-store` ausgeliefert — auch `/terms`, `/legal-notice` und die
 * zehn `/docs`-Seiten, also unveraenderlicher Text. Live gemessen kostete das
 * 360–510 ms TTFB bei durchgehend `X-Vercel-Cache: MISS`.
 *
 * Die oeffentlichen Seiten verlieren dadurch nichts: sie hatten nie eine
 * Theme-Wahl. Der ThemeProvider erzwang dort bisher ausdruecklich `light`
 * („the public site keeps one deliberate, always-light mood"), und genau das
 * ergibt sich jetzt von selbst — `:root` in globals.css IST der helle Satz,
 * und ohne Provider setzt niemand eine Theme-Klasse. Gleiches Bild, ein
 * Script weniger. Der ThemeProvider sitzt seither nur noch in
 * `(app)/layout.tsx`, wo ohnehin dynamisch gerendert wird und der Nonce
 * nichts kostet.
 *
 * `suppressHydrationWarning` bleibt: next-themes schreibt die Theme-Klasse
 * weiterhin an genau dieses `<html>`, nur eben aus einem tiefer liegenden
 * Layout heraus.
 *
 * MotionShell bleibt hier oben — `prefers-reduced-motion` ist
 * Barrierefreiheit und muss auch oeffentlich gelten. Eine Client-Komponente
 * macht die Seite nicht dynamisch, nur `headers()`/`cookies()` taeten das.
 *
 * SiteSpeedInsights (Vercel Speed Insights) steht aus demselben Grund hier:
 * es soll die oeffentlichen Seiten messen, auf denen Besucher ankommen, nicht
 * nur die App. Ob und was es sendet, steht in der Komponente und in
 * app/(marketing)/(legal)/privacy/page.tsx.
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="font-sans antialiased">
        <MotionShell>{children}</MotionShell>
        <SiteSpeedInsights />
        <FreshDocumentForThirdParties />
      </body>
    </html>
  );
}
