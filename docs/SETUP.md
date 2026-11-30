# Setup, Betrieb und Aufbau

Für den Betrieb von promptprinter.app und für alle, die das Projekt selbst betreiben
wollen: der Code steht unter der [MIT-Lizenz](../LICENSE), Name, Logo und die Bilder von
Finn sind ausgenommen (README, "Lizenz"). Was PromptPrinter ist und kann, steht
im [README](../README.md).

## Tech-Stack

- **Next.js 16** (App Router) · **React 19** · **TypeScript** (strict)
- **Supabase**, Auth, Postgres, Row-Level-Security
- **Z.ai (GLM)** als Standard-Modell, Gemini als Zweit-Provider, dazu eigene
  Keys der Nutzer (Anthropic, OpenAI, Gemini, OpenAI-kompatible Endpunkte);
  selbst betrieben ein eigenes Modell über eine OpenAI-kompatible Schnittstelle
  (Ollama, siehe "Selbst betreiben"); ohne Key läuft der Stub-Modus
- **Upstash Redis**, Rate-Limiting · **Vercel**, Hosting
- **Tailwind** mit HSL-Token-System · **Framer Motion** · **next-themes**
- **Vitest** für Unit-Tests · **Docker** für Dev (Hot-Reload) und Prod (standalone)

## Schnellstart

```bash
# 1. Abhängigkeiten
npm install

# 2. Env anlegen (siehe „Environment" unten)
cp .env.example .env.local
#   → NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY und SUPABASE_SERVICE_ROLE_KEY eintragen

# 3. Datenbank-Migrationen einspielen
#    Supabase SQL-Editor oder CLI, ALLE Dateien in supabase/migrations/ der
#    Reihe nach, von 0001 aufwärts (kein Endpunkt hier genannt, der sonst bei
#    jeder neuen Migration erneut veraltet, M-23 im Audit vom 06.09.2026).

# 4. Dev-Server
npm run dev          # http://localhost:3000
```

Ohne `ZAI_API_KEY` (bzw. `GEMINI_API_KEY` als Zweit-Provider, oder `LLM_BASE_URL` mit
`LLM_MODEL` für ein eigenes Modell, siehe "Selbst betreiben") antwortet
`/api/chat` im **Stub-Modus** (eine Demo-Antwort), der Flow bleibt testbar, ohne
API-Quota zu verbrauchen. Der Modellzugriff ist in
[`src/server/llm/`](../src/server/llm/index.ts) gekapselt (Z.ai primär, Gemini
sekundär).

Die Gedächtnis-Analyse hat bewusst **keinen** Stub: eine erfundene Faktenliste
wäre schlimmer als gar keine, weil sie danach in jeden Prompt dieses Projekts
wandert. Ohne Provider-Key sagt sie ab, auch lokal.

## Selbst betreiben

PromptPrinter läuft auch ohne die Dienste von promptprinter.app: ohne Upstash, Turnstile und Resend,
mit einem eigenen Modell über die Chat-Schnittstelle von OpenAI (`/v1/chat/completions`). Standard ist
[Ollama](https://ollama.com); jeder andere Server mit dieser Schnittstelle geht auch (LM Studio, llama.cpp, vLLM,
OpenRouter). Nötig sind Node 24, Docker (für den lokalen Supabase-Stack) und der Modell-Server.

### Der Schalter: `SELF_HOSTED=1`

Der Einzelbetrieb ([`src/server/self-hosted.ts`](../src/server/self-hosted.ts)) ist für eine Installation in
**einem** Prozess gedacht (`npm run dev`, `npm start`, das Docker-Image). Nur der Wert `1` schaltet ihn ein, und er
ändert genau drei Dinge:

| | Ohne `SELF_HOSTED` (promptprinter.app) | Mit `SELF_HOSTED=1` |
|---|---|---|
| Upstash | in Produktion Pflicht, sonst bricht der Start ab | optional, das Ratenlimit zählt im Speicher des Prozesses |
| `LLM_BASE_URL` | nur eine öffentliche https-Adresse | auch `localhost`, das eigene Netz, der Docker-Host, auch http |
| Plan | Free chattet nur mit Gratis-Prompts oder eigenem Key | jedes Konto chattet auf `LLM_BASE_URL`, ohne Gratis-Rahmen |

Unverändert auch im Einzelbetrieb:

- Endpunkte, die Nutzer unter "Eigene API-Keys" eintragen, dürfen nie lokal sein (SSRF-Sperre,
  [`url-safety.ts`](../src/server/security/url-safety.ts)): sonst könnte jedes Konto den Server Anfragen in das Netz
  des Betreibers schicken lassen.
- Das Stundenlimit je Konto und das Tagesbudget (`LLM_DAILY_CALL_BUDGET`, wirkt nur mit Upstash) gelten weiter.
- Die Startprüfung verlangt Supabase, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL` und
  `API_KEY_ENCRYPTION_SECRET`, und in Produktion eine https-Adresse (oder `ALLOW_INSECURE_APP_URL=1`).
- Auf Vercel gilt der Schalter nie: dort laufen viele Instanzen, ein Limiter im Speicher begrenzt nichts. Mit
  `SELF_HOSTED=1` bricht der Start dort ab, statt den Wert still zu übergehen.

Ein Zug auf dem eigenen Endpunkt braucht keine Einwilligung zu Z.ai (die gilt nur für den Z.ai-Pfad,
[`consent.ts`](../src/server/consent.ts)). Turnstile ist ohne `NEXT_PUBLIC_TURNSTILE_SITE_KEY` aus (die Formulare
gehen ohne Mensch-Prüfung), und das Kontaktformular sagt ohne `RESEND_API_KEY` "gerade nicht verfügbar". Nichts
davon hält den Start auf.

### 1. Modell

```bash
ollama pull qwen3
```

Ollama hört danach auf `http://localhost:11434`. Ein anderer Server: `LLM_BASE_URL` auf seine Basis-Adresse setzen
(`http://localhost:1234/v1` bei LM Studio), `LLM_API_KEY` nur, wenn er einen Key verlangt.

### 2. Code und Datenbank

Die Datenbank ist derselbe lokale Supabase-Stack wie für die [Ende-zu-Ende-Tests](#ende-zu-ende-tests): Postgres,
Anmeldung, Speicher und ein Postfach (Mailpit), gebaut aus `supabase/migrations/`. Die Bestätigungsmail ist dort
aus, ein neues Konto kann sofort chatten.

```bash
git clone https://github.com/BajKasum/PromptPrinter.git
cd PromptPrinter
npm ci
npx --yes supabase@2.119.0 start
npx --yes supabase@2.119.0 status -o env
```

Die Rechte von `anon` und `authenticated` setzen die Migrationen je Tabelle selbst (ab 0065), unabhängig von den
Standardrechten der Datenbank; eine ältere Installation holt das mit den neuen Migrationen nach.

`status -o env` zeigt `API_URL` (`http://127.0.0.1:54321`), `ANON_KEY` und `SERVICE_ROLE_KEY`. Das
Supabase-Studio liegt auf `http://127.0.0.1:54323`, die Mails auf `http://127.0.0.1:54324`.

Die Links in den Mails baut Supabase aus der Site URL, im lokalen Stack `site_url` in `supabase/config.toml`
(`http://localhost:3000`). Läuft die App unter einer anderen Adresse, dort eintragen, dann `supabase stop` und
`start`; bei einem gehosteten Supabase-Projekt im Dashboard unter *Authentication → URL Configuration*.

### 3. Umgebung

```bash
cp .env.example .env.local
```

In `.env.local` eintragen (die übrigen Zeilen der Vorlage leer lassen):

```bash
SELF_HOSTED=1
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY aus supabase status>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY aus supabase status>
NEXT_PUBLIC_APP_URL=http://localhost:3000
API_KEY_ENCRYPTION_SECRET=<Ausgabe von: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))">
LLM_BASE_URL=http://localhost:11434/v1
LLM_MODEL=qwen3
```

`ZAI_API_KEY` und `GEMINI_API_KEY` bleiben leer: sie kämen vor dem eigenen Endpunkt, der Start warnt dann.

### 4. Starten

Entwicklung, mit Hot-Reload:

```bash
npm run dev
```

Gebaut, wie im Betrieb:

```bash
npm run build
npm start
```

`http://localhost:3000` öffnen, ein Konto anlegen, chatten. Für `npm start` gehört in `.env.local` zusätzlich
`ALLOW_INSECURE_APP_URL=1`, solange die Adresse http ist; mit einem Reverse Proxy, der TLS beendet, stattdessen die
https-Adresse in `NEXT_PUBLIC_APP_URL` und `TRUSTED_PROXY_HOPS` ([DOCKER.md](DOCKER.md), "Hinter einem Reverse
Proxy betreiben").

### Mit Docker

Das Produktions-Image liest Build- und Laufzeitwerte aus `.env`. Aus dem Container heraus ist der eigene Rechner
`host.docker.internal`; `docker-compose.prod.yml` trägt den Namen über `extra_hosts` ein, damit er auch unter
Linux gilt:

```bash
cp .env.local .env
```

In `.env` ändern:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3001
ALLOW_INSECURE_APP_URL=1
LLM_BASE_URL=http://host.docker.internal:11434/v1
NEXT_PUBLIC_SUPABASE_URL=http://host.docker.internal:54321
```

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

Die App läuft dann auf `http://localhost:3001`.

`NEXT_PUBLIC_SUPABASE_URL` wird beim Bauen eingebacken und gilt für den Browser UND den Server im Container: beide
müssen Supabase unter derselben Adresse erreichen. `127.0.0.1` zeigt im Container auf den Container selbst, deshalb
`host.docker.internal`. Der Browser auf dem eigenen Rechner muss diesen Namen ebenfalls auflösen, und zwar auf den
eigenen Rechner. Docker Desktop schreibt dafür eine Zeile in die hosts-Datei, mit der IP-Adresse von damals: wechselt
der Rechner das Netz, zeigt sie ins Leere. Dann die Zeile auf `127.0.0.1 host.docker.internal` ändern, oder ein
gehostetes Supabase-Projekt nehmen (eine Adresse für beide).

Unter Linux hört Ollama nur auf `127.0.0.1`, ein Container erreicht es über `host-gateway` dann nicht. Docker Desktop
leitet dorthin weiter, unter Linux braucht Ollama `OLLAMA_HOST=0.0.0.0` (und eine Firewall davor).

### Aktualisieren

Auf den gewünschten Stand wechseln (`git pull` oder ein Tag aus den Releases), dann:

```bash
npm ci
npx --yes supabase@2.119.0 stop
npx --yes supabase@2.119.0 start
npx --yes supabase@2.119.0 migration up
```

`stop` und `start` lassen den lokalen Stack `config.toml` und die Mail-Vorlagen neu lesen, die Daten bleiben.
`migration up` spielt die neuen Migrationen in die vorhandene Datenbank. Danach neu bauen und starten. An einer
bestehenden Installation ist diese Folge nicht durchgespielt.

Ein gehostetes Supabase-Projekt bekommt die Migrationen mit `supabase db push`. Seine Auth-Einstellungen und
Mail-Vorlagen pflegt man im Dashboard: [Auth-Mails](#auth-mails-eigener-versand) und [Passwort ändern](#passwort-ändern).

### Was im Einzelbetrieb anders bleibt

- **Ein Prozess.** Mehrere Instanzen hinter einem Lastverteiler bräuchten Upstash, sonst zählt jede für sich.
  Dann `SELF_HOSTED` weglassen und Upstash setzen.
- **Wer sich registriert, chattet auf dem eigenen Modell.** Eine Installation, die im Internet steht, ist damit
  offen für jeden, der ein Konto anlegt. Das Stundenlimit bremst, die Registrierung schliesst es nicht: dafür in
  `supabase/config.toml` (`[auth]`, `enable_signup = false`, dann `supabase stop` und `start`) oder im
  Supabase-Dashboard die Registrierung abschalten, sobald die eigenen Konten angelegt sind.
- **http.** Die Policy der Seiten trägt `upgrade-insecure-requests`. Auf `http://localhost` stellt der Browser
  deshalb Weiterleitungen auf https um, die dann ins Leere gehen (eine Fehlermeldung in der Konsole, die Seite
  lädt trotzdem). Für den Betrieb gehört TLS davor.
- **Speed Insights** misst nur auf Vercel (`VERCEL` gesetzt) und lädt auf einer eigenen Installation nichts
  ([Geschwindigkeitsmessung](#geschwindigkeitsmessung-vercel-speed-insights)).
- **Zeitgrenzen.** Bis zum ersten Textstück hat der Endpunkt 60 Sekunden, danach 45 Sekunden Leerlauf, und 270
  Sekunden je Zug, Wiederholungen eingeschlossen (`LLM_STREAM_IDLE_TIMEOUT_MS`, `LLM_STREAM_TOTAL_TIMEOUT_MS`, die
  Gesamtgrenze höchstens 285). Die Analyse des Projekt-Gedächtnisses hat 60 Sekunden. Ein grosses Modell auf einer
  CPU kann das überschreiten; dann ein kleineres Modell nehmen.
- **Abschlussgrund.** Meldet der Endpunkt `finish_reason` `length` (auch `max_tokens`, `model_length`,
  `model_context_window_exceeded`), steht an der Antwort „Gekürzt“, ebenso wenn der Strom ohne `finish_reason` und
  ohne `data: [DONE]` endet. `[DONE]` ohne Grund gilt als fertig. Ein `error` im Strom und `content_filter` enden
  wie ein Fehler.
- **Bilder** gehen als `image_url` an den Endpunkt. Ein Modell ohne Bildverständnis lehnt sie ab oder übergeht
  sie.
- **Denkende Modelle** (etwa qwen3): schickt der Server den Denktext als `reasoning_content` oder als
  `<think>…</think>` im Text, erscheint er im Chat. Wie Ollama das macht, ist nicht geprüft; im Zweifel ein Modell
  ohne Denkmodus nehmen oder das Denken am Server abschalten.

### Geprüft und nicht geprüft

Geprüft am 2026-11-18, mit dem lokalen Supabase-Stack und einem Stub-Server, der die Schnittstelle von Ollama
nachbildet (`POST /v1/chat/completions`, Strom als SSE), im Browser (Chromium, ohne Fenster): `npm run build` und
`npm start` mit `SELF_HOSTED=1` und ohne Upstash, sowie das Image aus dem `Dockerfile` (Ziel `runner`), gestartet
per `docker run` mit denselben Werten wie in `docker-compose.prod.yml` (die Compose-Datei selbst nur mit
`docker compose config`). Jeweils: Start ohne Abbruch, `/api/health` 200, ein Free-Konto registriert sich, sieht
keinen Key-Hinweis, bekommt die Antwort über `LLM_BASE_URL` (ohne Authorization-Kopf, mit Finns Systemprompt),
der Verlauf ist nach dem Neuladen da, ein Projekt lässt sich anlegen. Für den Browser im Docker-Lauf zeigte
`host.docker.internal` auf `127.0.0.1` (siehe "Mit Docker").

Nicht geprüft: ein echtes Ollama und ein echtes Modell (die Qualität von Finns Prompts mit kleinen lokalen Modellen
ist nicht gemessen), Linux als Docker-Host, LM Studio und die übrigen Server.

## Releases

- **Web-App:** ein Tag `vX.Y.Z` auf `main` und ein GitHub-Release dazu, Release Notes englisch. Nummer nach SemVer:
  Fehlerbehebungen heben die letzte Stelle, neue Funktionen die mittlere, ein Bruch die erste (etwa eine Migration,
  die eine bestehende Installation ohne eigenen Handgriff nicht übersteht). `version` in `package.json` und im
  Lockfile trägt dieselbe Nummer (`npm version X.Y.Z --no-git-tag-version`).
- **Release Notes** nennen, was Selbstbetreiber tun müssen (neue Migrationen, geänderte Mail-Vorlagen), und was
  ungeprüft ist. Keine Angaben zu offenen Sicherheitslücken.
- **Terminal-App:** auf npm als `promptprinter`, eigene Nummer, eigener Weg
  ([cli/CLAUDE.md](../cli/CLAUDE.md), "Veröffentlichung"). Dort steht auch der Eintrag im MCP-Register
  (`cli/server.json`), der erst nach der npm-Fassung folgt.

## Scripts

| Befehl | Zweck |
|---|---|
| `npm run dev` | Dev-Server mit Hot-Reload |
| `npm run build` | Production-Build (standalone) |
| `npm run start` | Gebauten Build starten |
| `npm run lint` | ESLint-CLI (`eslint . --max-warnings 0`, jede Warnung stoppt das Gate) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest (Unit-Tests) |
| `npm run test:coverage` | Dieselben Tests mit Messung der Abdeckung (V8), schreibt `coverage/` und eine Tabelle je Verzeichnis (siehe „Testabdeckung") |
| `npm run test:e2e` | Playwright-Smoketests im Browser gegen einen lokalen Supabase-Stack (siehe „Ende-zu-Ende-Tests", braucht Docker) |
| `npm run test:e2e:prod` | Dieselbe Technik gegen den Produktionsaufbau (`next build`, `next start`), siehe „Browser-Test gegen den Produktionsaufbau" |
| `node scripts/take-screenshots.mjs` | Screenshots aller Seiten in Light+Dark → `screenshots_Docs/` (braucht laufenden Dev-Server, Chrome und `SCREENSHOT_EMAIL`/`SCREENSHOT_PASSWORD` in `.env.local`) |
| `node scripts/reconcile-project-files-storage.mjs` | Verwaiste Objekte in `project-files` oder `chat-attachments` finden, mit `--delete` entfernen (siehe „Verwaiste Dateien im Speicher") |

## Environment

Vorlage: [`.env.example`](../.env.example). Welche Datei wo gelesen wird:

| Datei | Wird gelesen von |
|---|---|
| `.env.local` | `npm run dev`, Dev-Docker (`docker-compose.yml`), Screenshot-Script |
| `.env` | Prod-Docker (`docker-compose.prod.yml`, via `env_file`) |
| `.env.example` | nur Vorlage (committed) |

**Regel:** Secrets niemals mit `NEXT_PUBLIC_*` prefixen, die landen sonst im
Client-Bundle. Server-seitige Keys (`SUPABASE_SERVICE_ROLE_KEY`, `ZAI_API_KEY`)
bleiben ohne Prefix.

### Deploy-Checkliste

Diese sieben Variablen sind in Produktion **Pflicht**, nicht optional. Fehlt eine,
bricht der Start mit einer Meldung ab, die sie benennt (`src/server/env.ts`, geprüft
beim Boot über `src/instrumentation.ts`):

| Variable | Warum sie load-bearing ist |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ohne Supabase keine Anmeldung, keine Daten |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | dito |
| `SUPABASE_SERVICE_ROLE_KEY` | Kontolöschung (`/api/account`) braucht Admin-Rechte |
| `NEXT_PUBLIC_APP_URL` | Sonst verlinken Bestätigungs- und Reset-Mails auf `localhost:3000` |
| `API_KEY_ENCRYPTION_SECRET` | BYOK wirft beim Speichern eines eigenen Keys. Mindestens 32 Zeichen Zufall: ein kürzerer Wert oder ein Platzhalter bricht den Start ebenfalls ab |
| `UPSTASH_REDIS_REST_URL` | **Ohne Upstash antworten ALLE API-Routen mit 429** |
| `UPSTASH_REDIS_REST_TOKEN` | dito |

Im Einzelbetrieb (`SELF_HOSTED=1`, Abschnitt "Selbst betreiben") fallen die beiden
`UPSTASH_*` weg: ein Prozess, das Ratenlimit zählt im Speicher. Auf Vercel gilt der
Schalter nie.

Der Upstash-Punkt ist der unangenehmste: `src/server/security/rate-limit.ts` scheitert in
Produktion bewusst geschlossen, statt auf einen Limiter zurückzufallen, der über
mehrere Instanzen hinweg gar nichts mehr begrenzt. Der resultierende 429 sieht
nach Rate-Limit aus, nicht nach fehlender Konfiguration — deshalb der
Start-Abbruch statt einer stillen Fehlfunktion.

Ohne `ZAI_API_KEY`/`GEMINI_API_KEY` startet die App, warnt aber: der Chat läuft
dann im Stub-Modus und liefert eine Demo-Antwort statt einer echten.

Optional, aber für die Suche nützlich: `GOOGLE_SITE_VERIFICATION` und
`BING_SITE_VERIFICATION` (Inhaber-Nachweis für Search Console und Bing, siehe
`.env.example`). In Produktion bleiben beide leer: `promptprinter.app` ist in der
Search Console eine Domain-Property, bestätigt über einen TXT-Eintrag
`google-site-verification=…` auf der Hauptdomain in Vercel DNS. Diesen Eintrag
nicht löschen, sonst verliert die Property ihre Bestätigung.

### BYOK-Secret rotieren

`API_KEY_ENCRYPTION_SECRET` verschlüsselt die Keys, die Nutzer in den
Einstellungen hinterlegen. Ein unlesbarer Key lehnt den Chat dieses Kontos ab
(`getUserOverride()` meldet `unreadable`), deshalb darf der Wert nie einfach
wechseln. Eine Rotation geht so:

1. Neues Secret erzeugen (mindestens 32 Zeichen Zufall, Befehl in `.env.example`).
2. In Vercel `API_KEY_ENCRYPTION_SECRET_PREVIOUS` = altes Secret,
   `API_KEY_ENCRYPTION_SECRET` = neues Secret. Deployen. Die App liest ab jetzt
   Keys unter beiden Secrets und schreibt nur noch unter dem neuen. Beim Start
   erscheint eine Warnung, solange die Rotation offen ist.
3. `scripts/rotate-byok-secret.mjs` im Probelauf (ohne `--apply`): zählt die
   offenen Zeilen. Schreibt nichts.
4. Dasselbe mit `--apply`: schlüsselt diese Zeilen unter dem neuen Secret neu.
   Es schreibt nur, solange noch der alte Chiffretext in der Zeile steht (hat
   ein Nutzer zwischendurch neu gespeichert, gewinnt sein Wert), und gibt nie
   einen Key oder ein Secret aus.
5. Probelauf noch einmal: "offen: 0".
6. `API_KEY_ENCRYPTION_SECRET_PREVIOUS` in Vercel löschen, deployen. **Erst jetzt
   ist das alte Secret wirklich ungültig**, solange die Variable steht, öffnet
   es alles, was noch nicht umgeschlüsselt ist.

Zeilen, die weder das alte noch das neue Secret öffnet, meldet das Skript mit
Exit 3 und Zeilen-ID. Es löscht nie etwas; der Nutzer muss den Key neu eingeben.
Das Skript liest die Werte bewusst nur aus der Umgebung, nie aus einer
`.env`-Datei (Aufruf im Kopfkommentar), damit eine Rotation nicht versehentlich
gegen die falsche Datenbank läuft.

**Format.** Ein gespeicherter Wert sieht so aus: `pp2.<kid>.<base64url(iv + tag + chiffretext)>`
(`src/server/security/crypto.ts`). Der Schlüssel entsteht per HKDF aus dem Secret, `kid` nennt das
Secret, und `user_id|provider` gehen als zusätzliche authentifizierte Daten ein: ein Wert lässt sich
nur in seiner eigenen Zeile öffnen. Der Start verlangt deshalb langen Zufall (Länge und Platzhalter in
`src/server/env.ts`), ein Passwort-KDF steht nicht mehr davor.

**Einen Wert ohne `pp2.`** (base64, scrypt mit festem Salz, ohne Bindung an die Zeile, das Format vor
dem 2. November 2026) öffnen weder die App noch das Skript: die App meldet den Key als unlesbar, das
Skript nennt die Zeile mit Exit 3, der Nutzer gibt den Key neu ein. In der Produktion lag am 3. November
2026 keine solche Zeile (`user_api_keys` war leer), und die App schreibt nur `pp2.`. Ein lokaler Stack
mit älteren Zeilen verhält sich genauso: den Key in den Einstellungen neu speichern.
Ohne `API_KEY_ENCRYPTION_SECRET_PREVIOUS` ist der Probelauf eine reine Prüfung. Die Probe mit echten
Zeilen gegen Postgres und PostgREST läuft in `e2e/byok-rotation.spec.ts`.

## Docker

Siehe [`DOCKER.md`](DOCKER.md), Dev (Hot-Reload, Port 3000) und Prod (standalone,
Port 3001) als jeweils ein Befehl.

## Design

Siehe [`DESIGN.md`](DESIGN.md), Token-System, Theme-Regeln, Komponenten-Status.

## Qualität

Vor jedem Commit muss das volle Gate grün sein:

```bash
npm run audit:gate && npm run typecheck && npm run lint && npm run test && npm run build
```

[CI](../.github/workflows/ci.yml) führt genau dieselbe Kette bei jedem Pull Request (Stand nach dem
Merge in `main`) und bei jedem Push auf `main` aus, ein Lauf je Commit (#222). Die Schritte stehen dort
nebeneinander statt nacheinander: Audit mit Typprüfung und Lint, die Tests in vier Teilen (`--shard`), der Build. Der Job
"Typecheck · Lint · Test · Build" wartet auf alle und ist nur grün, wenn alle grün sind; er ist die Pflichtprüfung für
`main`, sein Name bleibt deshalb stehen.
Ein Branch ohne PR hat keinen Lauf; von Hand: Actions, "CI", "Run workflow". Die Smoketests laufen getrennt in
[`e2e.yml`](../.github/workflows/e2e.yml) (nur wenn etwas Betroffenes geändert wird,
dazu wöchentlich), `docker.yml` hält den Docker-Pfad am Leben, und `audit.yml`
prüft täglich die Abhängigkeiten (siehe "Täglicher Audit" unten). `audit:gate` ist
`npm audit --audit-level=high`, nach Baum getrennt (`scripts/audit-gate.mjs`): ein Fund
im ausgelieferten Baum blockiert immer, einer nur in einem Entwicklungswerkzeug nur dann, wenn es
eine gepatchte Version gibt. Es gibt keine Ausnahmeliste.

`tests/guards/function-limits.test.ts` hält Funktionslänge (100 Zeilen ohne Leer- und Kommentarzeilen), Komplexität
(15) und Verschachtelung (4) je Funktion in `src/` und `cli/src/` als Ratsche fest: neue Funde und gewachsene Werte
schlagen fehl. Wer eine Funktion verkleinert, umbenennt oder verschiebt, schreibt den Basiswert neu:
`FUNCTION_BASELINE_WRITE=1 npx vitest run tests/guards/function-limits.test.ts` (PowerShell: vorher
`$env:FUNCTION_BASELINE_WRITE=1`, danach `Remove-Item Env:FUNCTION_BASELINE_WRITE`). Der Befehl schreibt auch
gewachsene Werte, der Diff der Datei zeigt sie.

Die Komponententests (`*.test.tsx`) laufen im Pool `vmThreads`. Wer darin `window.location` ersetzt, trägt die Datei in
`replacesLocation` in `vitest.config.ts` ein, sonst scheitert sie mit "Cannot redefine property: location".

### Abhängigkeiten (Dependabot)

[`.github/dependabot.yml`](../.github/dependabot.yml) schlägt montags um 5 Uhr
(Zürich) Updates für npm und GitHub Actions vor: Minor und Patch zusammen in
**einem** PR je Ökosystem, jeder Major einzeln, höchstens 5 (npm) bzw. 3
(Actions) offene PRs. Es gibt **keinen Auto-Merge**: jeder Dependabot-PR läuft
durch dieselbe CI wie jeder andere (CI, bei Änderung an `package*.json` auch
E2E, dazu eine Vercel-Vorschau) und wartet auf eine Entscheidung. Keiner dieser
Läufe braucht ein Repository-Secret.

Zwei Versionen sieht Dependabot **nicht**:

- **Supabase-CLI** (`2.119.0`): `version:` in `e2e.yml`, dieselbe Zahl in dieser
  Datei und in `e2e/support/env.ts`. Anheben heißt an allen Stellen.
  `tests/guards/pinned-versions.test.ts` scheitert, wenn sie auseinanderlaufen.
- **Playwright-Browser**: folgt dem Lockfile (Cache-Schlüssel in `e2e.yml`), also
  dem npm-Eintrag von `@playwright/test`.

**In den Repository-Einstellungen** (kein Code), unter *Settings → Code security*, sind die
Dependabot-Alarme und "Dependabot security updates" eingeschaltet (Stand 28.11.2026). GitHub
öffnet damit auch außerhalb des Montags einen PR, sobald ein Advisory eine Abhängigkeit trifft.

### Täglicher Audit

`npm audit` lief nur bei Pushes, ein neues Advisory färbte deshalb den nächsten,
unbeteiligten Push rot (23.09., 01.10., 06.10.2026). Der Workflow
[`audit.yml`](../.github/workflows/audit.yml) führt täglich um 4:37 UTC auf `main`
dasselbe Gate aus wie die CI (`node scripts/audit-gate.mjs`) und findet ein neues
Advisory am selben Tag. Ein geplanter Lauf färbt keinen Commit, deshalb meldet
[`scripts/audit-issue.mjs`](../scripts/audit-issue.mjs) das Ergebnis als
**GitHub-Issue** (Label `audit`, Titel "Audit: Abhängigkeiten brauchen eine
Entscheidung"):

- Audit gescheitert (ein blockierender Fund, Registry nicht erreichbar, oder der
  Lauf kam gar nicht bis zum Audit): Issue wird **einmal angelegt**, jeder weitere
  Fehlschlag ergänzt es um einen Kommentar.
- Wieder sauber: das Issue wird mit einem Kommentar geschlossen.

Ein Fund **nur in einem Entwicklungswerkzeug, ohne gepatchte Version** (Stand 2026-10-20:
`braces` über `eslint-config-next`) steht im Protokoll als "gemeldet, blockiert nicht"
und ist kein Fehlschlag, also auch kein Issue: es gäbe nichts zu entscheiden, und das
Issue bliebe offen, bis Upstream nachzieht. Er taucht in jedem Lauf des Gates auf, lokal,
in der CI und im täglichen Audit. Erkannt wird "ohne gepatchte Version" am Bereich des
Pakets im Bericht (`*`: jede veröffentlichte Version ist betroffen).

Der Lauf selbst wird bei einem Fehlschlag rot (Actions-Übersicht), ohne einen
Commit zu färben. **Meldeweg prüfen**, ohne dass es einen echten Fund gibt:
*Actions → Audit → Run workflow* mit `simulate_failure` angehakt (oder
`gh workflow run audit.yml -f simulate_failure=true`). Es entsteht ein Issue mit
dem Hinweis "Simulation"; danach von Hand schließen. Den Lauf ohne Haken
startet man ebenso, um nach einem Fix zu sehen, dass das Issue sich schließt.
Die Node-Version holt sich der Workflow aus `.nvmrc`.

### Node-Version

Eine Hauptversion für alles, was wir testen und ausliefern: **Node 24**. Bis zum
06.10.2026 lief Produktion auf 24 (Vercel), während CI, E2E, Docker und `.nvmrc`
auf 22 standen, getestet war also nie das, was ausgeliefert wurde.

Stand laut dem [offiziellen Release-Plan](https://github.com/nodejs/Release)
(`schedule.json`), geprüft am 06.10.2026: Node 24 ist Active LTS bis zum
20.10.2026, danach Maintenance, Support bis **30.04.2028**. Node 22 ist seit dem
21.10.2025 nur noch Maintenance (Support bis 30.04.2027), Node 20 ist seit dem
30.04.2026 abgekündigt. Node 26 wird am 28.10.2026 LTS, Vercel bietet laut seiner
API aber nur 24.x, 22.x und 20.x an.

Wo die Version steht (`tests/guards/node-version.test.ts` scheitert, wenn eine
Stelle abweicht):

| Stelle | Inhalt |
|---|---|
| `.nvmrc` | `24`, die Quelle der Wahrheit |
| `ci.yml`, `e2e.yml`, `audit.yml` | `setup-node` liest `.nvmrc` |
| `Dockerfile` | `node:24-alpine@sha256:…` in allen drei Stufen, derselbe Digest |
| `package.json` | `engines.node` = `24.x`, und `@types/node` auf `^24` |
| **Vercel-Projekt** | Einstellung "Node.js Version" = `24.x` (**außerhalb des Repositories, der Test kann sie nicht prüfen**) |

Vercel liest `engines.node` aus `package.json`, und das **übersteuert** die
Projekt-Einstellung. Entscheidend ist also die `engines`-Zeile, die der Test
prüft. Die Vercel-Einstellung trotzdem auf dieselbe Version zu stellen vermeidet,
dass sie bei einem späteren Löschen der `engines`-Zeile still etwas anderes
liefert.

**Hauptversion wechseln:** `.nvmrc`, `engines.node`, die drei `FROM` im
`Dockerfile`, `docs/DOCKER.md` und `@types/node` anheben (der Major ist für
Dependabot gesperrt, siehe `dependabot.yml`), die Vercel-Einstellung angleichen,
dann Gate, `npm run test:e2e` und ein Produktions-Deployment mit
`/api/health` abwarten.

**Basis-Image aktualisieren:** der Digest im `Dockerfile` zieht Sicherheitsupdates von
Node und Alpine nicht von selbst nach, das geschieht von Hand und bewusst. Neuen Wert lesen
(`docker buildx imagetools inspect node:24-alpine`, die Zeile `Digest:` des Index, damit
alle Plattformen gelten), in allen drei `FROM` ersetzen, der Docker-Workflow prüft das Image.

## Auth-Mails (eigener Versand)

**Vergebene Adressen:** Die Registrierung sagt, wenn eine Adresse schon ein Konto hat. Das nehmen wir hin (#230),
solange "Confirm email" aus ist: GoTrue meldet den Fall dann als Fehler, und eine neue Adresse bekommt sofort eine
Sitzung, verbergen liesse es sich also nicht. Anmeldung, Passwort-Reset und "erneut senden" verraten es nicht. Wird
"Confirm email" eingeschaltet, verschwindet auch dieser Unterschied.

Die App löst zwei Mails aus: die **Bestätigung** bei der Registrierung (samt
"erneut senden") und den **Passwort-Reset**. Beide laufen über Supabase Auth, und
ohne eigenen SMTP-Server über dessen Standardversand. Das ist für Produktion
nicht gedacht ([Supabase-Doku](https://supabase.com/docs/guides/auth/auth-smtp),
gelesen am 06.10.2026):

- **Nur Adressen aus dem Team des Projekts.** Ohne eigenen SMTP verweigert
  Supabase Auth die Zustellung an jede andere Adresse ("Email address not
  authorized").
- Ein niedriges Limit, das sich ohne Ankündigung ändern kann.
- Keine Zusage zu Zustellung oder Verfügbarkeit.

### Stand (06.10.2026), und was daran nicht belegt ist

Belegt (Auth-Logs und `auth.users`, nur Zähler gelesen):

- **Registrierungen laufen ohne Mail.** Eine Registrierung vom 05.10.2026 wurde
  sofort eingeloggt (`immediate_login_after_signup`), und bei keinem der 5 Konten
  wurde je eine Bestätigung ausgelöst. "E-Mail bestätigen" ist in Produktion also
  aus. Das ist auch eine Lücke: wer sich mit fremder Adresse anmeldet, muss sie
  nicht besitzen. Einschalten geht erst mit funktionierendem Versand (sonst kommt
  niemand mehr ins Konto).
- **Passwort-Reset trifft jeden außer dem Team.** Wer sein Passwort vergisst,
  bekäme die Mail nicht, solange kein eigener SMTP eingetragen ist.
- **Die DNS-Zone von `promptprinter.app` liegt bei Vercel** (`ns1/ns2.vercel-dns.com`)
  und trägt **weder MX noch SPF, DKIM oder DMARC**. Die Kontaktadresse der Seite
  ist eine Gmail-Adresse (`legal.ts`), es gibt also kein Postfach unter der Domain.

**Nicht belegt, nur das Dashboard zeigt es:** ob ein eigener SMTP eingetragen ist
(im Repository und in den Logs deutet nichts darauf hin), die Vorlagen, die dort
heute stehen, und die dort gesetzten Limits. Nachsehen (nur lesen):

1. *Authentication → Emails → SMTP Settings*: Schalter "Enable custom SMTP" (aus
   = Standardversand), Absender, Host.
2. *Authentication → Rate Limits*: "Rate limit for sending emails".
3. *Authentication → Sign In / Providers → Email*: "Confirm email".
4. *Authentication → Emails → Templates*: Text und Link von "Confirm signup" und
   "Reset Password".
5. *Authentication → URL Configuration*: Site URL `https://promptprinter.app` (daraus
   bauen die Mail-Vorlagen ihre Links), Redirect URLs enthalten
   `https://promptprinter.app/**` (ohne sie ignoriert Supabase das `redirectTo` der
   Anmeldung über Google und GitHub und schickt auf die Site URL).

### Gewählt: Resend (15.10.2026)

Statt Brevo (der Abschnitt darunter bleibt als Alternative) läuft der Versand über
**Resend**, weil Kasum dort schon ein Konto hat (Artemis Hebammen, Kazuvate). Stand:

- **Domain** `promptprinter.app` in Resend, Region **Irland (eu-west-1)**, Status "Verified".
  Resend hat die DNS-Einträge über die Vercel-Anbindung selbst angelegt: TXT
  `resend._domainkey` (DKIM) und die CNAME `send` und `rsend`. Den `_dmarc`-Eintrag
  (TXT `v=DMARC1; p=none;`, nur beobachten, nichts abweisen) hat Claude am 15.10.2026 bei
  Vercel angelegt und gegen `ns1.vercel-dns.com` gelesen.
- **Supabase** (*Authentication → Emails → SMTP Settings*): Host `smtp.resend.com`, Port
  `465`, Benutzer `resend`, Passwort = ein Resend-API-Key nur für diese Domain
  (*Sending access*), Absender `noreply@promptprinter.app`, Name `PromptPrinter`. Das
  Limit bleibt bei 30 Mails pro Stunde (Resends Gratis-Tarif erlaubt laut Plan 100 am Tag).
- **Vorlagen** aus `supabase/templates/` im Dashboard eingefügt, auf Kasums Angabe. "Confirm signup" und "Reset
  Password" stehen dort seit dem 2026-11-29 in der Fassung, die den Link aus der Site URL baut (am Dashboard belegt).
- **Geprüft (2026-11-29):** ein Passwort-Reset mit Kasums eigener Adresse, Mail, Link und neues Passwort gingen (laut
  Kasum).
- **Nicht belegt:** die Zustellung an eine fremde Adresse. Es gab keinen solchen Test
  (Kasum wollte keinen). "Confirm email" bleibt deshalb **aus**: es einzuschalten, ohne
  dass der Versand an Fremde je lief, ließe jede neue Registrierung ohne Zugang, sobald
  er klemmt. Prüfen: Schritt 7 unten (Reset mit einer Adresse außerhalb des Teams),
  bei Fehlern die SQL aus Schritt 7 und in Resend *Logs*.
- **Datenschutz:** Resend (Plus Five Five, Inc., USA; Versand aus Irland, Vertrag sieht
  überwiegend die USA vor, Aufbewahrung der Mailinhalte 30 Tage) steht als Empfänger in
  Ziffer 2, 4, 5 und 6 der Datenschutzerklärung (Stand 15.10.2026). Ob die Firma zum Data
  Privacy Framework zertifiziert ist, ist **nicht geprüft** und steht deshalb nicht im Text;
  die Übermittlung stützt sich auf die Standardvertragsklauseln. Juristisch ansehen lassen.

### Einrichten (Brevo)

Brevo ist nur der Vorschlag (französische Firma, EU-Datenhaltung als Standard,
SMTP-Relay), **gebucht ist nichts**. Die Gratis-Konditionen (laut Drittquellen 300
Mails pro Tag) vor der Buchung auf brevo.com selbst prüfen. Ein anderer Anbieter
ändert nur die Werte in den Schritten 2 bis 4.

1. **Konto** bei Brevo anlegen. Der Anbieter ist neuer Auftragsverarbeiter:
   Auftragsverarbeitungsvertrag annehmen, und der Datenschutz-Text muss vor dem
   ersten Versand stehen (Entwurf im Vault, juristisch ansehen lassen).
2. **Absender-Domain** `promptprinter.app` in Brevo hinzufügen (*Senders, Domains
   & Dedicated IPs → Domains*). Brevo zeigt dann **drei DNS-Einträge** an
   ([Anleitung von Brevo](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC)):

   | Eintrag | Zweck | Wert |
   |---|---|---|
   | TXT "Brevo code" | beweist, dass die Domain dir gehört | von Brevo angezeigt |
   | DKIM (1 TXT oder 2 CNAME) | signiert jede Mail | von Brevo angezeigt |
   | TXT `_dmarc` | sagt Empfängern, was mit unsignierten Mails passiert | Brevo schlägt `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` vor |

   Die Werte **nicht raten, nicht abtippen**: von Brevo kopieren. Einen SPF-Eintrag
   nennt Brevo nicht als Pflicht, die Domain hat heute keinen. DMARC mit `p=none`
   beobachtet nur; erst wenn die Berichte nach einigen Wochen sauber sind, auf
   `quarantine` heben.

   **Wo eintragen:** Vercel → *Domains* → `promptprinter.app` → *DNS Records* →
   *Add*, oder `vercel dns add promptprinter.app <Name> TXT "<Wert>"`. Ein TXT-
   oder CNAME-Eintrag berührt die A-Einträge der Webseite nicht. Danach in Brevo
   "Authenticate" drücken und auf grünes Häkchen warten. Absender:
   `noreply@promptprinter.app`, ein Absender in der Domain **ohne Postfach**.
   Antworten gehen ins Leere, und Supabases SMTP-Maske kennt kein Reply-To. Die
   Vorlagen bitten deshalb nie um eine Antwort, und der Impressum-Link darin
   führt zur Kontaktadresse.
3. **SMTP-Zugang** in Brevo (*SMTP & API → SMTP*): Host `smtp-relay.brevo.com`,
   Port `587`, Benutzer = der dort angezeigte SMTP-Login, Passwort = ein neu
   erzeugter **SMTP-Schlüssel**. Der Schlüssel gehört nur in das Supabase-
   Dashboard, nie in dieses Repository, nie in Vercel, nie in einen Chat.
4. **Supabase** (*Authentication → Emails → SMTP Settings*): "Enable custom SMTP"
   einschalten, Host, Port, Benutzer, Passwort aus Schritt 3, Absenderadresse
   `noreply@promptprinter.app`, Absendername `PromptPrinter`.
5. **Limit anheben** (*Authentication → Rate Limits → Rate limit for sending
   emails*): Mit eigenem SMTP gilt laut Supabase zunächst ein niedriges Limit (30
   Mails pro Stunde). Auf einen Wert stellen, der zu Brevos Tageslimit passt.
6. **Vorlagen einfügen** (*Authentication → Emails → Templates*). Die Quelle sind
   die Dateien im Repository, Betreff und Text jeweils kopieren:

   | Vorlage im Dashboard | Datei | Betreff | Löst die App aus? |
   |---|---|---|---|
   | Confirm signup | `supabase/templates/confirmation.html` | Confirm your email address for PromptPrinter | ja |
   | Reset Password | `supabase/templates/recovery.html` | Reset your PromptPrinter password | ja |
   | Change Email Address | `supabase/templates/email_change.html` | Confirm your new email address | nein (gibt es nicht, die Route löst den Link nicht ein) |
   | Invite user | `supabase/templates/invite.html` | You've been invited to PromptPrinter | nein (nur über das Dashboard) |

   Die Vorlagen sind englisch wie die Website (seit 2026-11-30); wer sie ändert, fügt sie im Dashboard neu ein.

   *Magic Link* und *Reauthentication* lösen weder App noch Dashboard aus, ihr
   englischer Standardtext bleibt, wie er ist. **Jeder Link in den Vorlagen läuft
   über `/auth/callback`** (`token_hash` + `type`, kein `ConfirmationURL`), weil
   die Route nur diese Form und den PKCE-`code` kennt.

   **Jeder Link ist fest aus der Site URL gebaut**
   (`{{ .SiteURL }}/auth/callback?…&next=…`), nie aus `{{ .RedirectTo }}`: den Wert
   bestimmt, wer die Mail anfordert, und `/auth/v1/recover` ist mit dem Anon-Key
   direkt erreichbar. Ein darin mitgegebenes `token_hash` stünde vor dem echten, und
   wer klickt, wäre in einem fremden Konto angemeldet (#376). Vor dem Einfügen die
   Site URL prüfen (oben, Punkt 5): zeigt sie woandershin, führen alle Mail-Links
   dorthin. Die Route löst ausserdem keinen Link mit doppeltem `token_hash` oder
   `type` ein, nur die Arten der Vorlagen ohne den E-Mail-Wechsel (die App bietet keinen an),
   und führt einen Reset-Link immer auf
   "Neues Passwort". Wer einen eigenen Link selbst verschickt, meldet den Klickenden
   weiter in seinem Konto an; bei einem Reset-Link steht dort die fremde Adresse.

   `tests/guards/auth-mail-templates.test.ts` hält die Dateien fest; **er sieht
   das Dashboard nicht**: wer eine Datei ändert, fügt sie dort neu ein.

   **Warum `token_hash` und nicht Supabases `ConfirmationURL`:** der Link geht auf
   jedem Gerät (Mail am Handy öffnen, Reset am Rechner angefordert). Die
   `ConfirmationURL` ist ein PKCE-Link und geht nur in dem Browser, der den Reset
   angefordert hat. Der `token_hash`-Weg stellt bei GoTrue immer die
   Anmeldemethode `otp` aus (nicht `recovery`), und die Seite "Neues Passwort"
   (`src/features/auth/lib/recovery-session.ts`) lässt eine frische `otp`-Sitzung
   (höchstens 10 Minuten alt) deshalb durch. Bis zum 06.10.2026 tat sie das nicht:
   jeder Reset über diese Vorlage endete bei "Link ungültig". Gefunden hat es
   `e2e/password-reset.spec.ts`. Steht im Dashboard noch die Standardvorlage mit
   `ConfirmationURL`, funktioniert der Reset weiter (dann nur im selben Browser).
7. **Mit einer echten Registrierung und einem echten Reset prüfen** (Kasum, mit
   einem Postfach, das nicht zum Team gehört): Passwort-Reset anfordern, Mail im
   Postfach (und nicht im Spam?) öffnen, neues Passwort setzen, einloggen. Danach
   in den Auth-Logs nach Fehlern sehen (nur lesen):

   ```sql
   select timestamp, event_message from logs
   where source = 'auth_logs'
     and (event_message ilike '%smtp%' or event_message ilike '%authorized%'
          or event_message ilike '%rate%' or event_message ilike '%mail%')
   order by timestamp desc limit 30
   ```

   Gesucht: `Email address not authorized` (SMTP nicht aktiv), `over_email_send_rate_limit`
   (Limit aus Schritt 5), SMTP-Verbindungsfehler (falscher Host, Port oder Schlüssel).
   Die Logs behalten auf dem Gratis-Tarif nur einen Tag.
8. **Erst danach** (und nur wenn gewollt): "Confirm email" einschalten. Dann
   bekommt jedes neue Konto die Bestätigungsmail, und der Registrierungs-
   Bildschirm zeigt "Schau in dein Postfach" statt des Sofort-Logins.

## KI-Kennzeichnung (EU-KI-Verordnung Art. 50)

Stand 2026-10-17, Rechts-Audit R-9. **Keine Rechtsberatung, und aus Sekundärquellen: weder den Verhaltenskodex
(10.06.2026) noch die Leitlinien der Kommission (C(2026) 5054, 20.07.2026) habe ich im Wortlaut gelesen.**

- **Abs. 1 (Chatbot sagt, dass er eine KI ist):** erledigt. "Finn ist eine KI und kann Fehler machen." steht
  dauerhaft unter dem Eingabefeld (seit 2026-09-28).
- **Abs. 2 (Ausgabe maschinenlesbar kennzeichnen):** gilt seit 2026-08-02; für Systeme, die vor diesem Tag am
  Markt waren, gilt laut Berichten über den Digital Omnibus **2026-12-02**. Ob PromptPrinter davor am Markt war,
  weiss Kasum. Ob ein Chat, der Prompts als Text erzeugt, unter die Ausnahme "Unterstützung
  bei der Standardbearbeitung / keine wesentliche Änderung der Eingabe" fällt, ist **offen**: Finn erzeugt neuen
  Text aus einer Idee, die Ausnahme dürfte also nicht greifen.
- **Was umgesetzt ist** (`shared/lib/ai-marker.ts`): eine erste, maschinenlesbare Schicht. Die Antwort von `/api/chat`
  trägt `x-ai-generated: true`; eine heruntergeladene Markdown-Antwort beginnt mit einem HTML-Kommentar
  (`<!-- ai-generated: true; … -->`); eine exportierte PDF trägt die Eigenschaften Betreff und Schlüsselwort
  und unten auf jeder Seite "made with AI".
- **Was nicht:** das Wasserzeichen (für reinen Text gibt es kein anerkanntes Verfahren; der Kodex verlangt
  "mindestens zwei Schichten" und nennt keine Einzelmethode), ein Weg, die Herkunft zu prüfen (Erkennungsschnittstelle),
  und eine Markierung im Text selbst, den man kopiert: ein Zusatz im Prompt würde das Ergebnis in der anderen
  KI verändern. Ob eine Schicht reicht, ist offen. Hat Z.ai die Ausgabe schon selbst gekennzeichnet, ist die
  Frage, wer als Anbieter gilt, wenn man ein fremdes Modell einbindet: auch das steht nicht in meinen Quellen.
- **Beobachten:** Kodex und Leitlinien im Wortlaut lesen (Kommission, digital-strategy.ec.europa.eu), vor dem 2. Dezember.

## Sitzungs-Cookie (Entscheid: bleibt lesbar)

Das Sitzungs-Cookie von Supabase ist nicht `HttpOnly` und lebt 400 Tage (Vorgabe von `@supabase/ssr`). Das bleibt so, bewusst:

- **HttpOnly bricht die App.** `createBrowserClient` liest die Sitzung aus `document.cookie`, und 18 Browser-Dateien nutzen diesen Client (Anmeldung per OAuth, Passwort ändern, Chats, Projekte, Dateien, Prompts, Einstellungen, Befehlspalette). Ohne lesbares Cookie wären sie alle nicht angemeldet. Vorher müsste jeder dieser Zugriffe hinter eine Server-Route, Datei-Uploads hinter signierte Adressen: ein eigener Umbau.
- **Ein kürzeres `maxAge` allein schützt kaum.** Ein ausgelesenes Refresh-Token hängt nicht am Cookie im Browser des Angreifers, und eine feste Höchstdauer der Sitzung bräuchte eine eigene Prüfung auf dem Server. Kosten für echte Nutzer: häufigeres Abmelden.
- **Was den Schaden begrenzt:** CSP mit Nonce auf den App-Routen, kein rohes HTML aus Markdown, frische Anmeldung vor dem Löschen des Kontos (`features/auth/lib/fresh-sign-in.ts`).

Einstellungen der Produktion, am 2026-11-02 im Dashboard gelesen (Authentication → Sessions), nichts geändert:

| Einstellung | Wert | Bedeutung |
|---|---|---|
| Time-box user sessions | 0 (nie) | Keine Höchstdauer, nur im Pro-Tarif von Supabase änderbar |
| Inactivity timeout | 0 (nie) | Kein Abmelden nach Inaktivität, nur im Pro-Tarif änderbar |
| Enforce single session per user | aus | Mehrere Geräte zugleich, nur im Pro-Tarif änderbar |
| Access token expiry | 3600 Sekunden | Ein ausgelesenes Access-Token gilt höchstens eine Stunde |
| Detect and revoke compromised refresh tokens | an | Wird ein schon rotiertes Token wiederverwendet, widerruft Supabase die Sitzung |
| Refresh token reuse interval | 10 Sekunden | Solange gilt ein rotiertes Token noch als derselbe Vorgang (für Tabs, die gleichzeitig erneuern) |

Eine Sitzung läuft also nicht von selbst ab. Was sie beendet: Abmelden, Löschen des Kontos oder die Wiederverwendung eines rotierten Tokens, die bei einem gestohlenen Token auffällt, sobald Angreifer und Nutzer es beide erneuern.

## Sicherheitsprotokoll

Zwei Stufen, beide nur mit der Kennung des Kontos: nie eine Adresse, ein Key oder Inhalt. `redactContext` schwärzt nach dem Namen des Felds, `safeSecurityContext` (`src/server/security/security-log.ts`) zusätzlich Adressen und Keys in den Werten.

| Vorgang | Ereignis | Wo es steht |
|---|---|---|
| Anmelden | `auth.sign_in_succeeded`, `auth.sign_in_failed` (Grund: `invalid_credentials`, `throttled`, `other`) | Log |
| Registrieren | `auth.sign_up_succeeded`, `auth.sign_up_failed` (Grund: `rejected`, `weak_password`) | Log |
| Passwort-Reset, Bestätigung erneut senden | `auth.password_reset_requested`, `auth.confirmation_resent` | Log |
| Abgelehnter Zugriff (401, 403, 404 auf eine fremde Kennung, 403 an einer Grenze) | `access.denied`, mit Route und Status, an einer Grenze mit `reason` (`attachment_storage`, `project_limit`), jede zehnte Absage | Log |
| Absage des Ratenlimits | `rate_limit.rejected`, mit Bereich und Konto, jede zehnte, nie die Adresse | Log |
| Eigener Key gespeichert, ersetzt, aktiviert, entfernt | `api_key.saved`, `api_key.activated`, `api_key.removed` | Log und Tabelle |
| Einwilligung in Z.ai erteilt, widerrufen | `consent.zai_granted`, `consent.zai_withdrawn` | Log und Tabelle |
| Konto gelöscht | `account.deleted` | Log und Tabelle |
| Terminal freigegeben, abgelehnt, angemeldet, abgemeldet | `cli.login_approved`, `cli.login_denied`, `cli.session_issued`, `cli.session_revoked` | Log und Tabelle |

Aufbewahrung:

- **Log:** das Laufzeit-Log von Vercel, auf dem Hobby-Tarif **eine Stunde** ([Vercel, "Runtime Logs"](https://vercel.com/docs/logs/runtime), gelesen am 2026-11-02). Ein Angriffsmuster lässt sich dort live sehen, nach einem Tag ist nichts mehr da. Anmeldungen stehen zusätzlich im eigenen Protokoll von Supabase Auth, ohne Bezug zu diesen Einträgen.
- **Tabelle `public.security_events`:** **180 Tage.** Der Job `prune-security-events` (pg_cron, täglich 03:17 UTC) ruft `prune_security_events()` auf und löscht nur, was älter ist. Die Tabelle ist nur zum Anhängen: `anon` und `authenticated` haben kein Recht, `service_role` darf lesen und schreiben, aber weder ändern noch löschen. `user_id` hat bewusst keinen Fremdschlüssel: "Konto gelöscht" muss das Konto überleben, nur diese eine Kennung bleibt bis zum Ablauf der Frist.

Einen Vorfall nachsehen (SQL-Editor im Dashboard):

```sql
select created_at, event, details from public.security_events
where user_id = '<konto>' order by created_at desc;
```

Prüfen, ob der Job läuft: `select jobname, schedule, active from cron.job;` und `select status, start_time from cron.job_run_details order by start_time desc limit 5;`.

Administrator-Aktionen gibt es in der App keine: `profiles.is_admin` hebt nur Grenzen auf, und Änderungen am Konto laufen im Supabase-Dashboard. Nicht geprüft ist der Betrieb an einem echten Tag: es gibt kein Staging, und die Menge der Logzeilen ist nicht gemessen.

## Terminal-Anmeldung (Entscheid: absichern, kein eigener Token-Typ)

Das Terminal bekommt eine echte Supabase-Sitzung, einen eigenen, eng begrenzten Token-Typ gibt es bewusst nicht (#228). Ein solches Token nähme den Routen die Row Level Security als zweite Linie, und selbst geprägte Tokens brächten ein neues Geheimnis. Der Preis: das Token kann, was der Browser kann. Es gilt auch direkt an der Data API, an Storage und am Auth-Server, nicht nur am Chat; `tests/guards/bearer-routes.test.ts` begrenzt nur, welche Routen der App einen Bearer-Kopf lesen.

Stattdessen ist die Sitzung beherrschbar:

| Massnahme | Wo | Was sie leistet |
|---|---|---|
| Anfrage-Details auf `/cli` | `cli_device_requests`, `server/cli-login/request-context.ts` | Adresse, ungefährer Ort (nur auf Vercel, aus dessen Köpfen), Programm, Hinweis bei anderer Adresse als der Browser. Bleiben höchstens einen Tag über den Ablauf der Anfrage hinaus |
| Liste und Einzelwiderruf | `cli_sessions`, `/api/cli/sessions`, Einstellungen | Jede ausgestellte Sitzung steht in der Tabelle. Widerrufen löscht die Zeile in `auth.sessions`, damit auch die Refresh-Tokens. Das trifft nur eingetragene Sitzungen, nie einen Browser |
| Höchstalter 30 Tage | `CLI_SESSION_MAX_AGE_MS`, `cli_sessions.expires_at` | Chat und `/api/cli/refresh` weisen eine ältere Sitzung ab und beenden sie. Der Job `prune-cli-login` (pg_cron, stündlich) beendet abgelaufene Sitzungen auch dann, wenn jemand das Refresh-Token direkt bei Supabase einlöst |
| Bearer nur für eingetragene Terminals | `api/chat/gate.ts` | Das Access-Token einer Browser-Sitzung gilt am Chat nicht als Terminal |
| Protokoll | `security_events` | `cli.login_approved`, `cli.login_denied`, `cli.session_issued`, `cli.session_revoked` (`via`: `terminal`, `settings`, `max_age`) |

Das Abmelden (`/api/cli/logout`) prüft das Token zuerst beim Auth-Server und liest `cli_sessions` erst danach; auch eine Sitzung über dem Höchstalter meldet sich so ab.

Was das nicht leistet:

- **Ein schon ausgestelltes Access-Token gilt an der Data API bis zu seinem Ablauf weiter, höchstens eine Stunde** (Access token expiry der Produktion, siehe "Sitzungs-Cookie"). Am Chat ist es sofort tot, denn `getUser()` fragt den Auth-Server. Ein signiertes Token lässt sich nicht zurückholen.
- **Zwischen zwei Läufen des Jobs** lässt sich eine abgelaufene Sitzung direkt bei Supabase noch bis zu einer Stunde erneuern.
- **Der Umfang des Tokens bleibt der volle.** Wer es stiehlt, hat bis zum Widerruf den Zugriff des Browsers. Das nennt auch der Hilfe-Artikel. Neu zu entscheiden, sobald das Terminal mehr tun soll als chatten oder ein Token auf fremden Rechnern liegen soll.

"Abmelden" im Kontomenü ruft `signOut()` mit dem Standard `global` auf und beendet alle Sitzungen des Kontos, auch die Terminals; die Einstellungen und der Hilfe-Artikel sagen das. Eine Sitzung, die vor dieser Tabelle ausgestellt wurde, hat keinen Eintrag und wird am Chat abgewiesen: neu anmelden.

## Anmelden: Sperre je Konto

`/api/auth` sperrt eine E-Mail-Adresse, sobald in einem Fenster von 15 Minuten (ab dem ersten Fehlversuch) zehn Fehlversuche gezählt sind, bis das Fenster abläuft (`src/server/security/sign-in-throttle.ts`). Jeder Versuch reserviert seinen Platz vor dem Aufruf bei Supabase, gleichzeitige Versuche kommen deshalb nicht gemeinsam an der Sperre vorbei; ein Versuch, der nicht an falschen Zugangsdaten scheitert, gibt ihn zurück. Dazu kommen Turnstile und das Limit je IP.

**Was das nicht leistet.** Die Sperre gilt nur für diese Route. Den Passwort-Grant von Supabase Auth (`/auth/v1/token?grant_type=password`) erreicht jeder mit dem öffentlichen Anon-Key auch direkt. Dort greifen weder Turnstile noch die Sperre, nur die Grenze von Supabase Auth für `/auth/v1/token`: 1800 Anfragen in der Stunde je IP, Spitzen bis 30 ([Supabase, "Production Checklist", Auth rate limits](https://supabase.com/docs/guides/deployment/going-into-prod)). Schon eine einzige Adresse kommt dort also auf weit mehr Versuche als die zehn je Viertelstunde über `/api/auth`. Im Code lässt sich das nicht schliessen:

| Weg | Was er braucht | Stand |
|---|---|---|
| CAPTCHA in Supabase Auth einschalten und das Turnstile-Token an Supabase weiterreichen (`options.captchaToken`), statt es in `/api/auth` selbst zu prüfen | Einstellung im Dashboard und der Schalter `AUTH_CAPTCHA_VIA_SUPABASE` (ein Token ist nur einmal einlösbar, es darf also nur einer prüfen) | **gebaut, aus**: Schritte unten, Kasum schaltet um |
| Password Verification Hook, der die Sperre je Konto auch dort durchsetzt | Tarif Teams oder Enterprise ([Supabase, "Auth Hooks"](https://supabase.com/docs/guides/auth/auth-hooks)) | nicht auf Free |
| Grenze für `/auth/v1/token` im Dashboard enger stellen | Einstellung im Dashboard | schadet eher: dieselbe Grenze gilt für das Erneuern der Sitzung, und `/api/auth` wie der Proxy (`src/proxy.ts`) sprechen von Vercels Servern aus mit Supabase, teilen sich also deren Adressen |

### Umschalten: Supabase prüft das CAPTCHA

`/api/auth` kann das Turnstile-Token an Supabase Auth weiterreichen, statt es selbst zu prüfen (`src/server/security/auth-captcha.ts`). Dann verlangt Supabase das CAPTCHA auch auf dem direkten Weg mit dem Anon-Key, für Anmelden mit Passwort, Registrieren, Reset und erneutes Senden der Bestätigung. Alle vier laufen in diesem Projekt nur über `/api/auth` und geben das Token mit; OAuth, der zweite Faktor, `/auth/callback` und die Terminal-Anmeldung (Admin-Client) prüft Supabase nicht auf ein CAPTCHA. Der Schalter ist aus, bis Kasum umschaltet:

1. **Vercel:** Umgebungswert `AUTH_CAPTCHA_VIA_SUPABASE` = `true` für Production setzen, noch **nicht** neu ausliefern. Ein neuer Wert wirkt erst mit der nächsten Auslieferung. `TURNSTILE_SECRET` bleibt gesetzt (`server/env.ts` verlangt es neben dem Site Key).
2. **Supabase-Dashboard,** Projekt `ykcdbtmiuvntvysynhkx`: Authentication → Attack Protection → "Enable Captcha protection", Anbieter Turnstile, als Secret derselbe Wert wie `TURNSTILE_SECRET` (Cloudflare → Turnstile → das Widget dieser Seite). Speichern. Ab jetzt scheitern Anmeldungen über die laufende Fassung, weil beide das Token einlösen wollen.
3. **Sofort neu ausliefern** (Vercel → Deployments → letztes Production-Deployment → Redeploy). Die Lücke aus Schritt 2 dauert so lange wie der Build, rund eine Minute. Diese Reihenfolge, weil die umgekehrte eine Minute ganz ohne Prüfung liesse.
4. **Prüfen:** im Browser abmelden, anmelden, ein Reset anfordern: beides geht. Dann der direkte Weg ohne Token, er muss abgelehnt werden (400, Meldung mit "captcha"):

   ```bash
   curl -s -X POST "https://ykcdbtmiuvntvysynhkx.supabase.co/auth/v1/token?grant_type=password" -H "apikey: <anon-key>" -H "content-type: application/json" -d '{"email":"test@example.com","password":"falsch-falsch"}'
   ```

   Im Log von Vercel taucht bei abgelehnten Tokens `turnstile.rejected` mit `reason: "supabase"` auf.
5. **Zurück,** falls etwas klemmt: in Supabase das CAPTCHA aus, in Vercel den Wert löschen, neu ausliefern. Wieder in dieser Reihenfolge.

Danach CLAUDE.md ("Auth") und diese Tabelle auf "an" setzen. Der Satz "Supabases eigenes CAPTCHA bleibt aus" gilt dann nicht mehr, es prüft dann nur noch Supabase.

Bis dahin schützen die Passwortregeln (mindestens zehn Zeichen, keine häufigen Passwörter; serverseitig nur bei der Registrierung über `/api/auth`, beim Ändern prüft sie nur der Browser, ältere Konten sind nicht erfasst) und der optionale zweite Faktor.

## Passwort ändern

Die App ändert Passwörter nur über den Reset (`/reset-password`), und die Seite "Neues Passwort" lässt nur eine
Sitzung aus einem Reset-Link durch (`features/auth/lib/recovery-session.ts`). Geschrieben wird aber direkt bei
Supabase Auth (`updateUser`), das jede Sitzung selbst aufrufen kann. Die Schranke dort sind zwei Einstellungen im
Dashboard unter *Authentication → Sign In / Providers → Email* (#385). **Beide sind seit dem 2026-11-29
eingeschaltet** (Kasum, am Dashboard belegt):

| Einstellung | Wirkung |
|---|---|
| "Secure password change" | Eine Sitzung, die älter als 24 Stunden ist, braucht einen Code aus einer Mail an das Konto |
| "Require current password when updating" | Wer ein Passwort hat, muss das bisherige mitgeben. Ausgenommen sind Sitzungen aus einem Mail-Link (AMR `otp`, `magiclink`, `recovery`), der Reset geht also weiter |

**Was auch dann offen bleibt:** eine Sitzung aus einem Mail-Link oder der Terminal-Anmeldung (beide `otp`) und ein
Konto ohne Passwort (nur Google oder GitHub), solange die Sitzung jünger als 24 Stunden ist. Mit zweitem Faktor
braucht der Wechsel ausserdem AAL2. Lokal setzt `supabase/config.toml` `secure_password_change = true`; die zweite
Einstellung kennt die CLI-Version der Tests (2.119.0) noch nicht.

## Zweiter Faktor

Optional, TOTP über Supabase Auth (#237). TOTP ist auf gehosteten Projekten kostenlos und von sich aus an ([Supabase, "Multi-Factor Authentication (TOTP)"](https://supabase.com/docs/guides/auth/auth-mfa/totp)). Die Einstellungen führen durchs Einrichten, die Anmeldung fragt danach (`/login/second-factor`), alles läuft über `/api/auth/mfa`.

| Was | Verhalten mit eingerichtetem Faktor | Wo |
|---|---|---|
| Konto löschen | verlangt AAL2, zusätzlich zur frischen Anmeldung | `api/account` |
| Eigene Keys speichern, umschalten, entfernen | verlangt AAL2 | `api/settings/api-key` |
| Terminal freigeben | verlangt AAL2. Nachsehen und Ablehnen nicht, sie geben nichts her | `api/cli/approve` |
| App-Seiten | Weiterleitung zum Nachweis, das Ziel bleibt erhalten | `server/supabase/middleware.ts` |
| Passwort ändern | Supabase Auth verlangt AAL2, `/reset-password/update` schickt vorher zum Nachweis | `app/(auth)/reset-password/update` |
| Faktor einrichten | verlangt **in der App** eine frische Anmeldung (zehn Minuten): ein gestohlenes Cookie soll den Besitzer nicht mit einem fremden Faktor aussperren. Gilt nur für diese Route, siehe unten | `api/auth/mfa` |
| Faktor ausschalten, neue Wiederherstellungscodes | verlangt **in der App** einen Code aus der App, nicht nur eine AAL2-Sitzung: das Cookie ist für Skripte lesbar. Ausschalten gilt nur für diese Route, siehe unten | `api/auth/mfa` |

**Was das nicht leistet.** Ohne zweiten Nachweis hat eine Sitzung weiter AAL1, und alles ausser den Zeilen oben gilt dafür: Chat und Datenexport über ihre Routen, und vor allem die Data API direkt mit dem Anon-Key. RLS verlangt kein AAL2, denn Terminal-Sitzungen haben immer AAL1 und müssten sonst draussen bleiben. Das Passwort allein gibt also weiter Lesezugriff auf die eigenen Daten, nur eben nicht in der App und nicht auf die drei Aktionen. Das sagt auch der Hilfe-Artikel. Neu zu entscheiden, wenn der zweite Faktor das ganze Konto schützen soll: dann brauchen Terminals einen eigenen Weg.

**Frische Anmeldung und Code gelten nur in der App.** Supabase Auth selbst nimmt Einrichten, Bestätigen und Entfernen eines Faktors mit der Sitzung allein an (das Entfernen eines bestätigten Faktors mit AAL2), und das Sitzungs-Cookie ist bewusst nicht httpOnly. Die beiden letzten Zeilen der Tabelle schützen also den Weg über die App, nicht vor jemandem, der die Sitzung schon hat. Schliessen liesse sich das erst mit dem MFA Verification Hook von Supabase, den es nur ab Tarif Teams gibt; auf Free bleibt es dokumentiert. Die Wiederherstellungscodes liegen in einer eigenen Tabelle, die nur der Server schreibt, neue Codes gibt es nur über die Route.

**Terminals.** Eine Terminal-Sitzung bleibt AAL1, auch wenn der Browser beim Freigeben AAL2 hatte. Das ist gewollt: hat das Konto einen zweiten Faktor, lehnt Supabase Auth mit AAL1 ein neues Passwort ab, ein gestohlenes Terminal-Token kann dieses Konto also nicht übernehmen (ohne Faktor siehe "Passwort ändern"). Die Kehrseite: jede TOTP-Prüfung löscht alle Sitzungen des Kontos unter AAL2 (`InvalidateSessionsWithAALLessThan` in Supabase Auth), also auch die Terminals. Der Hilfe-Artikel und die Einstellungen sagen es.

**Rückweg bei Verlust des Geräts:**

1. **Wiederherstellungscode.** Beim Einrichten entstehen zehn, einmal sichtbar, nur als Hash gespeichert (`mfa_recovery_codes`, `server/security/recovery-codes.ts`). Anmelden, "Gerät verloren?", Code eingeben: der Server entfernt den Faktor und die übrigen Codes und hält es im Protokoll fest (`mfa.recovery_used`). Der Code ersetzt das Gerät, nicht die Anmeldung, das Passwort oder der OAuth-Anbieter bleiben nötig. Geprüft in `e2e/mfa.spec.ts`. Supabase Auth bringt eigene Codes erst als abgeschaltete Testfunktion mit, deshalb die eigene Tabelle.
2. **Betreiber.** Sind auch die Codes weg, bleibt das Kontaktformular. Vorher prüfen, ob das Konto dem Anfragenden gehört: Antwort von der Kontoadresse, dazu ein Reset-Link an diese Adresse, den er einlöst. Dann im SQL-Editor:

   ```sql
   delete from auth.mfa_factors where user_id = '<konto>';
   delete from public.mfa_recovery_codes where user_id = '<konto>';
   insert into public.security_events (event, user_id, details)
     values ('mfa.disabled', '<konto>', '{"via": "operator"}');
   ```

**Grenzen.** `/api/auth/mfa` lässt zehn Versuche in zehn Minuten je Konto und Anschluss zu (IPv6 je /64), für die sechsstelligen Codes und getrennt davon für die Wiederherstellungscodes. Bewusst keine Grenze je Konto über alle Anschlüsse: wer das Passwort kennt, leerte sie von ein paar Adressen aus und sperrte den Besitzer aus der App, bis ihm nur der Rückweg bliebe, der den Faktor abschaltet. Gegen Durchprobieren brächte sie wenig, denn Supabase Auth nimmt Codes auch direkt an und begrenzt `/auth/v1/factors/:id/verify` nur je IP, auf 15 Anfragen in der Minute ([Supabase, "Production Checklist", Auth rate limits](https://supabase.com/docs/guides/deployment/going-into-prod)); die Grenze der Route ist enger. Einen Faktor auf dem Produktionsprojekt hat noch niemand eingerichtet: ob der Schalter dort wirklich an ist, zeigt erst der erste Versuch, das Dashboard (Authentication → Multi-Factor) nennt es.

**Eigene API-Keys.** Die Data API kann `user_api_keys` seit Migration 0060 nur noch lesen (ohne `encrypted_key`). Schreiben, umschalten und entfernen geht nur über `api/settings/api-key`, die über `src/server/byok.ts` mit dem Service-Role-Schlüssel und der `user_id` der geprüften Sitzung schreibt. Die AAL2-Pflicht in der Tabelle oben gilt damit auf jedem Weg.

## Kontaktformular

`/contact` hat neben der Mailadresse ein Formular (`ContactForm`, Name freiwillig, E-Mail, Thema, Nachricht
mit 10 bis 4000 Zeichen). Es ist der zweite schnelle Kontaktweg, den das Impressum für Besucher aus
Deutschland braucht. Es sendet an `POST /api/contact`, die Route schickt die Nachricht per
`server/mail/resend.ts` an `LEGAL.email` (Antwortadresse = die des Absenders) und **speichert nichts**.

- **Einrichten:** in Resend einen API-Key mit *Sending access* für `promptprinter.app` anlegen, in
  Vercel als `RESEND_API_KEY` (Production) eintragen, neu deployen. Ohne den Wert antwortet die Route
  mit 503 und der Mailadresse im Text; die Seite bleibt benutzbar.
- **Schutz:** Ratenlimit 5 Nachrichten je Stunde und IP, **20 je Tag insgesamt** (das Resend-Konto ist
  dasselbe wie das der Auth-Mails, der Gratis-Tarif erlaubt 100 am Tag: ohne die zweite Grenze könnte ein
  Schwarm den Reset-Link echter Nutzer verdrängen), Köderfeld `website`, die Mensch-Prüfung von
  Cloudflare (`/contact` steht in `thirdPartiesFor()`, das Widget liegt jetzt in `shared/ui`).
- **Meldeweg für rechtswidrige Inhalte (Digital Services Act, Art. 16):** das Thema "Report illegal
  content" im Formular (`CONTACT_TOPICS`, `report`). Nur dort bestätigt die Route den Eingang per Mail an den
  Absender (Art. 16 Abs. 4), ohne dessen Nachricht zu wiederholen; bei jedem anderen Thema wäre eine
  Bestätigung an eine eingetippte Adresse ein Weg, Dritten Mails zuzustellen. Scheitert die Bestätigung, ist
  die Meldung trotzdem angekommen (Logeintrag `contact.ack_failed`). Die Entscheidung teilt Kasum von Hand mit.
- **Datenschutz:** Ziffern 2 (Kontaktformular), 3, 4 (Cloudflare, Resend), 6 und `/cookies`. Wer Felder
  ändert oder die Nachricht irgendwo speichert, zieht die Texte mit.
- **Nicht belegt:** dass eine Mail im Postfach ankommt. Der Versand lief nie gegen den echten Dienst
  (kein Schlüssel in der Entwicklung); der erste Test ist eine eigene Nachricht über das Formular.

## Grenzen je Anschluss

Was nicht am Konto hängt, zählt je Anschluss: die Ratenlimits ohne angemeldetes Konto (`rateLimitKey` ohne Konto, etwa Anmelden, Kontaktformular, die Anmeldung und die Leserouten der Terminal-App und das Öffnen geteilter Prompts), die Versuche beim zweiten Faktor je Konto und Anschluss (`rateLimitKeyPerAddress`) und die Tagesgrenze des Gratis-Rahmens (`FREE_TRIAL_TURNS_PER_IP_DAY` in `src/server/free-trial.ts`, Züge je Anschluss und UTC-Tag über alle Konten). Die Kennung bildet `clientAddressBucket` in `src/server/security/rate-limit.ts`: die Adresse aus `clientIp` (auf Vercel aus den Köpfen des Rands, sonst nach `TRUSTED_PROXY_HOPS`, siehe [DOCKER.md](DOCKER.md)), IPv6 als ihr /64 (`addressBucket` in `src/server/security/url-safety.ts`), `::ffff:a.b.c.d` wie die IPv4-Adresse. Ein Anschluss bekommt meist ein ganzes /64: mit der einzelnen Adresse finge er mit jeder neuen von vorn an und leerte über neue Konten das Tagesbudget des Gratis-Rahmens für alle anderen. Wer sich ein /64 teilt, teilt sich deshalb auch den Zähler. Turnstile bekommt weiter die genaue Adresse.

**Nicht geprüft:** ob Vercel bei promptprinter.app die IPv6-Adressen der Besucher weiterreicht. Die Tests (`rate-limit.test.ts`, `free-trial.test.ts`) prüfen die Schlüssel, nicht den Rand.

## Grenzen je Konto

Der Browser schreibt mit dem JWT des Nutzers direkt in die Datenbank, an den API-Routen und ihrem Ratenlimit vorbei. Deshalb stehen die Grenzen in der Datenbank (Migration `*_account_ceilings.sql`, für das Ändern gespeicherter Prompts `*_saved_prompts_ceiling_on_update.sql` mit der Funktion in der Fassung aus `*_saved_prompts_ceiling_execute.sql`, für ihre Versionen `*_saved_prompt_versions.sql`), als Trigger und in der Storage-Policy. Sie gelten über jeden Weg, auch über den Service-Role-Client. Die Zahlen stehen auch in `src/shared/lib/plans.ts`, `tests/guards/account-ceilings.test.ts` hält beide gleich, `e2e/account-limits.spec.ts` prüft die Wirkung gegen den lokalen Stack.

| Was | Grenze je Konto | Gilt für |
|---|---|---|
| Projekte | 3 | alle ausser Admins (`effectiveLimits`). Der Trigger nimmt ausserdem eine alte Zeile mit `plan = 'pro'` aus, `/api/projects` nicht |
| Chats (`conversations`) | 10 000 Zeilen | alle |
| Nachrichten (`messages`) | 50 000 Zeilen, 50 MiB | alle |
| Gespeicherte Prompts (`saved_prompts`) | 5 000 Zeilen, 20 MiB | alle |
| Versionen gespeicherter Prompts (`saved_prompt_versions`) | 20 000 Zeilen, 40 MiB | alle |
| Dateizeilen (`project_files`) | 500 Zeilen | alle |
| Objekte im Bucket `project-files` | 500 Objekte, 100 MiB | alle |

Dazu kommen die älteren Grenzen je Projekt (20 Dateien, 25 MiB) und je Konto für Chat-Anhänge (die Route, `chat-limits.ts`).

**Warum diese Zahlen.** Das aktivste Konto der Produktion hatte am 2026-11-02 89 Nachrichten (48 kB), 19 Chats, 3 gespeicherte Prompts und keine Dateien, die Datenbank war 13 MB gross. 50 000 Nachrichten sind 40 am Tag über mehr als drei Jahre. Free erreicht mit 3 Projekten höchstens 75 MiB Dateien. Zeilen allein reichen nicht: 50 000 Nachrichten mit je 40 000 Zeichen wären 2 GB. Die Bytes zählt `pg_column_size`, also den belegten Platz nach der Kompression.

Die Versionen zählen nur je Konto, nicht je Prompt, und gelöscht wird keine (Kasums Entscheid, Changelog 2026-11-21): 20 000 sind vier Fassungen jedes der 5 000 möglichen Prompts, 40 MiB das Doppelte der aktuellen Fassungen.

**Was sie nicht leisten.** Ein Konto belegt höchstens rund 125 MiB Datenbank und 100 MiB Speicher. Bei den Kontingenten des Supabase-Free-Tarifs (500 MB, 1 GB) reichen also ein paar Konten, um sie zu füllen, die Grenzen machen das nur teurer. Davor stehen die Anmeldung mit Turnstile und das Ratenlimit. Die Belegung steht im Supabase-Dashboard unter Organization → Usage, einen Alarm dafür gibt es nicht.

**An der Grenze.** Bestehende Daten bleiben: die Trigger laufen beim Einfügen, bei gespeicherten Prompts zusätzlich, wenn ein Ändern `outputs` eines Kontos ändert (sonst brächten viele kleine Zeilen, die danach wachsen, ein Konto auf rund 1 GB). Auch ein Konto über einer Grenze kann alles lesen und löschen und legt wieder an, sobald es darunter liegt; gespeicherte Prompts ändern kann es erst wieder unter der Byte-Grenze, weil sich alte und neue Grösse in der Datenbank nicht gleich messen lassen (Kommentar in `*_saved_prompts_ceiling_on_update.sql`). An der Grenze der Versionen scheitert jede Änderung des Texts samt ihrer Version, der Text bleibt beim alten; Umbenennen geht weiter, weil es keine Version anlegt. Die Datenbank antwortet mit einem Fehler (`P0001`, "Obergrenze des Kontos erreicht" oder "Projekt-Limit des Plans erreicht"), bei Dateien im Bucket mit einem Policy-Fehler. Die Oberfläche zeigt die allgemeine Fehlermeldung der jeweiligen Stelle, einen eigenen Text gibt es bewusst nicht, weil normale Nutzung nie anstösst. Nur `/api/projects` antwortet vorher freundlich. Im Chat: scheitert die Frage, antwortet die Route mit 503 und gibt die Reservierung zurück; passt nur die Antwort nicht mehr, kommt sie im Browser an, wird aber nicht gespeichert.

**Grenzfälle.** Parallele Einfügungen eines Kontos reiht eine Sperre (`pg_advisory_xact_lock`) hintereinander, die Grenze hält dabei genau. Im Bucket geht das nicht, weil die Grösse erst nach dem Hochladen feststeht: ein Upload kann die Bytes um höchstens ein Objekt (2 MiB) überschreiten, parallele Uploads um je eines. Die Zählung kostet an der Grenze von 50 000 Nachrichten rund 8 ms je Einfügung (lokal gemessen).

**Wer eine Zahl ändert:** neue Migration mit `create or replace` beziehungsweise neuem Trigger, `ACCOUNT_CEILINGS` in `plans.ts`, dieser Abschnitt, und den Guard auf die neue Datei richten. Die Byte-Grenze der gespeicherten Prompts steht in zwei Triggern (Einfügen und Ändern), beide nachziehen. Die Grenze der Versionen steht im Trigger `saved_prompt_versions_account_ceiling`.

## Versionen gespeicherter Prompts

Migration `0061_saved_prompt_versions.sql`. `saved_prompts.outputs` bleibt die aktuelle Fassung, alles, was einen gespeicherten Prompt liest (Liste, Teilen, Export für Entwickler, `api/cli/prompts` für CLI und MCP), läuft unverändert. Der Verlauf steht in `saved_prompt_versions`, je Version der ganze Text.

| Was | Wie |
|---|---|
| Wer schreibt | nur die Datenbank: die Trigger `saved_prompts_version_log_insert` und `_update` (Funktion `log_saved_prompt_versions()`, `security definer`) hängen nach jedem Einfügen und nach jeder Änderung von `outputs->>'prompt'` eine Version an. Umbenennen (`outputs.title`) und ein Update mit demselben Text legen keine an |
| Rechte | `authenticated` liest die eigenen Zeilen (Policy `saved_prompt_versions_owner_select`), `service_role` liest alles; insert, update und delete hat niemand. Wiederherstellen schreibt den alten Text als aktuelle Fassung zurück, der Trigger legt ihn als neueste Version an |
| Nummer | höchste Nummer des Prompts plus eins, `unique (prompt_id, version)` |
| Löschen | nur mit dem Prompt oder dem Konto (Fremdschlüssel `(prompt_id, user_id)` auf `saved_prompts (id, user_id)`) |
| Bestand | jeder Prompt, der beim Einspielen da ist, bekommt Version 1 mit seinem Text und seinem `created_at` |
| Grenze | 20 000 Versionen, 40 MiB je Konto ("Grenzen je Konto") |

Dazu zwei Verweise, an denen Speichern eine neue Version erkennt: `saved_prompts.conversation_id` (der Chat, aus dem gespeichert wurde) und `conversations.source_prompt_id` (der Prompt, aus dem ein Chat mit "Als Ausgangspunkt nutzen" entstand). Beide prüfen in der Policy, dass die Elternzeile demselben Konto gehört, und werden beim Löschen der Elternzeile leer (`on delete set null`). Das Leeren von `source_prompt_id` setzt `conversations.updated_at` nicht neu, sonst sprängen die Chats eines gelöschten Prompts an den Anfang der Liste.

In der Oberfläche: Speichern im Chat fragt "Als neue Version" oder "Als neuen Prompt", sobald es einen Kandidaten mit anderem Text gibt (`src/server/prompt-version-target.ts`: zuletzt aus diesem Chat gespeichert, sonst der Ursprung, für einen neuen Chat `?from=`); der erste Zug eines Chats aus "Als Ausgangspunkt nutzen" schickt `fromPromptId`, `openTurn` setzt `source_prompt_id` nur für einen eigenen Prompt. An der Karte: Text bearbeiten (`prompt-text-editor.tsx`), Verlauf ab zwei Versionen mit Wort-Diff (`src/shared/lib/word-diff.ts`, Myers ohne Paket, bei sehr vielen Änderungen über Zeilen) und Wiederherstellen (`prompt-history.tsx`). Ob der Prompt geteilt ist, lädt die Karte einmal je Aufklappen (`src/features/prompts/hooks/use-share-status.ts`), für Teilen, Bearbeiten und Verlauf derselbe Stand. Bearbeiten, Wiederherstellen und "Als neue Version" im Chat prüfen einen neuen Text vor dem Schreiben auf Schlüssel und persönliche Angaben, solange der Prompt geteilt sein kann: ein Stand, der noch lädt oder sich nicht lesen liess, zählt als geteilt (`src/shared/lib/prompt-share-status.ts`). Der Export des Kontos enthält den Verlauf.

Der Titel steht unter `/shared/<token>` als Überschrift: Umbenennen an der Karte prüft einen neuen Titel nach derselben Regel (`src/features/prompts/components/prompt-rename-field.tsx`, Enter fragt nur, erst "Trotzdem umbenennen" schreibt), und der Dialog vor dem ersten Teilen prüft Titel und Text zusammen.

Der Verlauf lädt nur, was zu sehen ist: beim Aufklappen der Karte und nach jeder neuen Fassung die Zahl der Versionen (`head: true`, keine Zeilen; scheitert sie, steht eine Zeile mit "Neu laden" da), beim Öffnen Nummern und Zeiten (`VERSIONS_PAGE` je Seite) und den Text nur der beiden verglichenen Fassungen. Ein geladener Text bleibt im Speicher der Karte, denn eine Version ändert sich nie. Wiederherstellen prüft und schreibt genau diesen geladenen Text; solange er fehlt, gibt es nichts wiederherzustellen.

`e2e/prompt-versions-db.spec.ts` prüft die Datenbank gegen den lokalen Stack, `e2e/prompt-versions.spec.ts` die Oberfläche; `tests/guards/migrations.test.ts` und `account-ceilings.test.ts` halten Rechte, Trigger und Zahlen fest.

## Ende-zu-Ende-Tests

Die Unit-Tests prüfen Bausteine, nicht, ob ein eingeloggter Nutzer durch das
Produkt kommt. Die Smoketests in [`e2e/`](../e2e) bedienen die App im echten
Browser (Playwright, Chromium) gegen einen **lokalen Supabase-Stack**, nie gegen
ein gehostetes Projekt.

### Ablauf

Voraussetzungen: Docker und die Supabase-CLI (Version wie in
[`e2e.yml`](../.github/workflows/e2e.yml), derzeit 2.119.0).

```bash
supabase start          # baut die Datenbank aus supabase/migrations/ neu auf
npm run test:e2e        # startet einen eigenen Dev-Server auf Port 3100
supabase stop           # danach (optional, --no-backup verwirft die Daten)
```

Ohne installierte CLI geht es auch so (Windows, Git Bash):

```bash
export E2E_SUPABASE_CLI="npx --yes supabase@2.119.0"
npx --yes supabase@2.119.0 start
npm run test:e2e
```

Einmalig: `npx playwright install chromium`. Ein einzelner Test:
`npx playwright test e2e/chat.spec.ts --project desktop`; mit Browserfenster
`--headed`; einen fehlgeschlagenen Lauf sieht man mit
`npx playwright show-report`.

### Was geprüft wird

| Datei | Prüft |
|---|---|
| `smoke.spec.ts` | der Test-Server spricht nur mit dem lokalen Stack (kein Supabase-Projekt, kein Turnstile aus `.env.local`), öffentliche Seiten antworten, Unbekanntes ist 404, die App ist ohne Anmeldung zu |
| `auth.spec.ts` | Registrieren, Abmelden, Anmelden über die Formulare, falsches Passwort, schwaches Passwort wird im Server abgewiesen |
| `password-reset.spec.ts` | Passwort-Reset über die **echte Mail** (lokales Postfach, Mailpit): Vorlage aus `supabase/templates/`, Link über `/auth/callback` mit `token_hash`, neues Passwort gilt, altes nicht, der Link ist nur einmal gültig |
| `chat.spec.ts` | Frage senden und Antwort, nach dem Neuladen noch da; Antwort neu erzeugen (alte Antwort ersetzt, Frage einmal); Textanhang landet in Tabelle UND Speicher, byte-gleich; ein Free-Konto sieht den Key-Hinweis vor dem Tippen |
| `projects.spec.ts` | Projekt anlegen, Anweisungen speichern, Datei hochladen, Chat im Projekt, Löschen räumt Zeilen und Dateien im Speicher auf |
| `account.spec.ts` | Datenexport (eigene Daten ja, fremde und Geheimnisse nein), Sprachwechsel, Konto löschen samt Dateien |
| `mobile.spec.ts` | Telefonmaß (Pixel 7): Menü, Chat, keine Seite läuft über den Rand |
| `byok-rotation.spec.ts` | `scripts/rotate-byok-secret.mjs` als eigener Prozess gegen echte Zeilen: Rotation, Wert ohne `pp2.` bleibt liegen, getauschte Chiffretexte, keine Ausgabe von Secrets |
| `account-deletion.spec.ts` | Konto mit aktivem eigenem Key lässt sich löschen, der nächste Key rückt beim Löschen des aktiven nach |
| `security-events.spec.ts` | Sicherheitsprotokoll: Routen schreiben hinein, Browser kommt nicht heran, der Server kann nichts umschreiben, die 180 Tage greifen |
| `cli-login.spec.ts` | Anmeldung des Terminals: Code, Freigabe, einmal abholen, Chat per Bearer, Details auf `/cli`, Einzelwiderruf in den Einstellungen, Höchstalter, Job in der Datenbank |
| `mfa.spec.ts` | Zweiter Faktor mit echten Codes: einrichten, Anmelden mit und ohne, die heiklen Aktionen auf AAL1, Rückweg mit Wiederherstellungscode, Passwort-Reset, Zusammenspiel mit Terminals |
| `prompt-versions-db.spec.ts` | Versionen in der Datenbank, als `authenticated` über PostgREST: Einfügen legt Version 1 an, Text ändern die nächste, Umbenennen keine, Wiederherstellen eine neue; ein fremdes Konto liest keine, niemand schreibt eine von Hand (auch der Server nicht); Chat am Prompt und Ursprung am Chat nur aus dem eigenen Konto; Löschen nimmt die Versionen mit und lässt `updated_at` des Chats stehen; die Grenze nach Zeilen und Bytes |
| `prompt-versions.spec.ts` | Versionen in der Oberfläche: zweimal speichern im selben Chat fragt nach der Version, ein Chat aus "Als Ausgangspunkt nutzen" vermerkt seinen Ursprung und bietet dessen Version an, Text an der Karte bearbeiten, Verlauf mit Wort-Diff, Wiederherstellen als neue Version, Umbenennen ohne Version |
| `saved-prompt-reuse.spec.ts` | gespeicherte Prompts wiederverwenden: Platzhalter ausfüllen auf `/prompts` und auf einem geteilten Link, "Als Ausgangspunkt nutzen" im globalen und im Projekt-Chat (nur ins Eingabefeld, fremde ID ergibt einen leeren Chat), jeder Export wörtlich gegen `shared/lib/prompt-export.ts`, `.prompt.md` als Download; gesendet wird erst beim eigenen Klick, genau einmal |
| `project-brain.spec.ts` | Projekt-Gedächtnis mit eigenem Key: unbekanntes Repo, Repo und Datei analysieren, Stand nach dem Neuladen, löschen (GitHub und OpenAI als Stellvertreter) |
| `contact.spec.ts` | Kontaktformular: Prüfung im Browser, Mail an den Betreiber, Bestätigung bei einer Meldung, Absage von Resend |
| `command-palette.spec.ts` | Befehlspalette: Strg+K, Chats und Projekte finden und öffnen, Escape, nicht unter einem Dialog |
| `guide.spec.ts` | Prompting-Anleitung: der Kapitelkopf liegt nie unter dem Kopf der Website samt Wasserkante (Laden, Klick in der Seitenleiste, "Next", Anker, am Handy auch nicht unter dem Balken "Contents"), die Leiste klappt zu und bleibt beim Wechsel zu |

### Was bewusst NICHT geprüft wird

- **Eine echte KI-Antwort.** Es ist kein Modell-Anbieter konfiguriert, der Chat
  antwortet mit der Demo-Antwort (Stub-Modus, nur in Entwicklung erlaubt, daher
  läuft der Test-Server im Dev-Modus). Dass die Antwort gut ist, prüft kein Test.
  Die Analyse des Projekt-Gedächtnisses antwortet mit einem Stellvertreter.
- **Der Sprachmodus.** Die Web Speech API gibt es in einem automatisierten
  Chromium nicht verlässlich, und ein Mikrofon gibt es nicht.
- **Turnstile**, **Upstash/Redis**,
  die **Bestätigungsmail bei der Registrierung**, **OAuth** (Google/GitHub).
  Der lokale Stack hat die Bestätigungsmail ausgeschaltet (`supabase/config.toml`),
  und Produktion läuft laut Auth-Logs (06.10.2026) ebenfalls ohne. Die Mail des
  Passwort-Resets dagegen wird geprüft (`password-reset.spec.ts`), **nicht aber**
  was im Dashboard der Produktion als Vorlage oder SMTP steht.
- **Den Produktions-Build.** `next start` verweigert den Stub-Chat, deshalb
  läuft hier der Dev-Server. Den Produktions-Build prüft ein eigener, kleiner
  Lauf (nächster Abschnitt); den Chat dort nicht.
- **Last, andere Browser, Tastatur-Barrierefreiheit.** Nur Chromium, ein Nutzer.
- **fr/it/es.** Die Tests laufen in der App auf Deutsch (jeder angemeldete Kontext setzt den Cookie `pp-locale=de`), die Anmeldeseiten davor sind englisch, der Sprachwechsel nur auf Englisch.

### Browser-Test gegen den Produktionsaufbau

Die Smoketests laufen im Entwicklungsmodus. Dort gilt eine andere
Content-Security-Policy (`'unsafe-eval'` ist erlaubt), und es läuft weder das
gebaute Bündel noch der statisch ausgelieferte Seitenbaum. Ein Fehler in der
Policy macht aber genau dort alle öffentlichen Seiten leer (05.08.2026,
Kommentar in `src/server/security/csp.ts`) und fiel bisher erst den ersten
echten Besuchern auf (#220). `e2e/prod/produktion.spec.ts` fährt deshalb
`next build` und `next start` mit `NODE_ENV=production` und öffnet die Seiten in
Chromium; Workflow [`e2e-prod.yml`](../.github/workflows/e2e-prod.yml), eigener
Lauf neben `e2e.yml`.

```bash
supabase start
npm run test:e2e:prod            # baut selbst, einige Minuten
E2E_PROD_SKIP_BUILD=1 npm run test:e2e:prod   # nur wiederholen, der letzte Build gilt
```

Der Lauf überschreibt `.next`: ein Dev-Server im selben Ordner gehört vorher
gestoppt. Port 3101 (`E2E_PROD_PORT`), neben dem Dev-Server der Smoketests auf 3100.

| Prüfung | Inhalt |
|---|---|
| Öffentliche Seiten (`/`, `/login`, `/signup`, `/reset-password`, `/pricing`, `/docs`, `/skill`, `/compare`, `/about`, eine 404-Seite) | Antwort mit der statischen Policy (`'unsafe-inline'`, kein Nonce, **kein** `'unsafe-eval'`, `script-src-attr 'none'`), HSTS und die übrigen Köpfe aus `next.config.ts`, kein `securitypolicyviolation`, keine Konsolenfehler, keine fehlgeschlagene Anfrage |
| Hydration | das Menü der Navigation öffnet sich im Telefonmaß (`/`, `/pricing`, `/docs`): es reagiert nur, wenn Nexts Hydrationsskripte gelaufen sind. Auf den Anmeldeseiten, die bewusst bei `'unsafe-inline'` bleiben (#238): der Knopf am Passwortfeld (`/login`, `/signup`), die Prüfung der Adresse im Formular (`/reset-password`). Turnstile lädt hier nicht, die Umgebung hat keinen Site-Key |
| `/api/health` | `ok`: der Start in Produktion (`env.ts`) ist mit den dokumentierten Pflichtvariablen durchgelaufen |
| `/chats/new` mit Anmeldung | Nonce-Policy ohne `'unsafe-inline'`; jedes Inline-Skript trägt genau diesen Nonce; die Eingabe reagiert; ein eingeschleustes Inline-Skript ohne Nonce läuft **nicht** und wird gemeldet (Gegenprobe, damit der Hörer nicht still bleibt, weil er nichts mehr sieht) |

Zwei Ausnahmen in der Konsolenprüfung, beide mit Grund im Test: der Prefetch einer
App-Seite, dessen Weiterleitung auf `/login` der Browser wegen
`upgrade-insecure-requests` auf https umstellt (nur auf der http-Adresse der Tests),
und ein abgebrochener Prefetch desselben Servers (`_rsc=`, `ERR_ABORTED`). Für
`/_vercel/…` gibt es keine: Speed Insights lädt nur auf Vercel, eine Anfrage dorthin
wäre unter `next start` ein 404 und damit ein Fund.
Die Anmeldung läuft über Cookies, die der Test mit `@supabase/ssr` selbst
schreibt, nicht über `/api/auth`: in Produktion fehlt dem Test ein echtes Upstash,
und das Ratenlimit antwortet dann mit 429.

**Gegengeprüft am 2026-11-01** (jeweils Fehler eingebaut, neu gebaut, der Test lief
rot, Quelltext wiederhergestellt): das Nonce in `(app)/layout.tsx` weggelassen (der
Test der App-Seite scheitert am Inline-Skript ohne Nonce) und `isAppPath()` immer wahr
gemacht, sodass jede Seite die strenge Policy bekommt (elf der zwölf Tests der
öffentlichen Seiten scheitern: falsche Policy und ein Menü, das sich nicht öffnet).

### Wie nah der lokale Stack an der Produktion ist

Am 05.10.2026 gemessen: nach `supabase start` stimmen Spalten, Richtlinien,
RLS-Stand, Indizes, Buckets sowie Tabellen- und Spaltenrechte für `anon` und
`authenticated` mit der Produktions-Datenbank überein (Hash über die sortierte
Liste, Zahl der Zeilen gleich). Die einzigen Unterschiede sind bekannt:

- Migration 0043 ist in Produktion noch nicht angewendet (Tabelle
  `subscriptions` und Spalte `profiles.stripe_customer_id` gibt es dort noch).
- `public.rls_auto_enable()` legt Supabase nur auf gehosteten Projekten an.
- Migration 0046 (`set_active_byok_provider` nicht mehr für `anon`) ist dort
  ebenfalls noch offen.

Dafür waren zwei Eingriffe im Repository nötig, und beide sind Absicht:

1. **`0003_harden_functions.sql`** setzte ein `REVOKE` auf `rls_auto_enable()`
   voraus, die es lokal nicht gibt: das Schema war aus dem Repository nicht
   nachbaubar. Das `REVOKE` ist jetzt bedingt (`to_regprocedure`), die Wirkung
   auf einem gehosteten Projekt ist unverändert.
2. **`supabase/roles.sql`** nimmt `anon` und `authenticated` die automatischen
   Rechte auf neu angelegte Tabellen (`alter default privileges`). Der lokale
   Stack vergibt sie von sich aus, Produktion nicht. Ohne diese Datei fiele ein
   vergessenes `GRANT` in einer Migration lokal nie auf und wäre in Produktion
   ein „permission denied": genau der Fehler, den 0002 einmal behoben hat.

### Sperren

- `e2e/support/env.ts` verweigert jede Datenbank-Adresse außer `127.0.0.1` und
  `localhost`. Die Tests legen Konten an und löschen sie wieder.
- Der Test-Server bekommt seine Umgebung vollständig vom Test: jede Variable aus
  `.env.example` (dazu die in `env.ts` benannten, die dort fehlen oder die das
  OpenAI-SDK selbst liest) steht auf leer und schlägt damit die echte
  `.env.local`, gesetzt wird nur, was `e2e/support/env.ts` nennt
  (`tests/guards/e2e-env.test.ts` meldet eine Variable, die der Code liest und die
  in der Vorlage fehlt). `smoke.spec.ts` prüft das an Werten, die dort wirklich
  stehen.
- GitHub, OpenAI und Resend erreicht der Test-Server nie:
  `node --require e2e/support/outbound-fakes.cjs` beantwortet ihre Anfragen mit den
  Stellvertretern aus `e2e/support/fakes.cjs` (geprüft gegen den Code der App in
  `tests/guards/e2e-fakes.test.ts`). Was der Server verschickt hat, steht je Lauf in
  einer Datei im Temp-Ordner.
- Der Test-Server läuft auf Port 3100 und nie auf einem schon laufenden Server
  (`reuseExistingServer: false`), damit ihn kein Dev-Server mit echten
  Zugangsdaten ersetzt.

### Neuer Test, neue Migration

Ein neuer Test bekommt sein Konto aus `support/fixtures.ts` (`signedIn`,
`makeAdmin` für den Chat) und räumt es selbst weg. Eine neue Migration braucht
nichts: `supabase start` wendet sie an, und fehlt ihr ein `GRANT`, fällt das hier
auf. Die Tests wurden einmal gegengeprüft, indem je ein Fehler in die App
eingebaut wurde (Projekt-Löschen ohne Speicher-Aufräumen, Export mit internem
Pfad, Schranke gegen schwache Passwörter aus): jeder machte genau den
zuständigen Test rot.

### Datenbank-Typen

Die Spaltennamen aller Abfragen prüft `npm run typecheck` gegen `src/shared/supabase/database.types.ts`. Die Datei ist erzeugt,
nie von Hand ändern. Nach jeder Migration neu schreiben, mit laufendem lokalem Stack und aus der Bash (PowerShell schriebe
UTF-16):

```bash
npx --yes supabase@2.119.0 gen types typescript --local --schema public > src/shared/supabase/database.types.ts
```

Die CLI-Version ist dieselbe wie in `e2e.yml`, dort vergleicht ein Schritt die Datei mit dem Schema aus den Migrationen.
`tests/guards/supabase-types.test.ts` verbietet `.maybeSingle<T>()` und Verwandte, weil sie den erkannten Zeilentyp ersetzen.
Nicht geprüft sind zwei Stellen, die Tabelle und Spalten als Daten führen: `server/account-export.ts` und
`accountsWithRows` in `server/activation-funnel.ts`; dort prüft der Typ nur den Tabellennamen.
Eine neue Tabelle mit `user_id` braucht nach dem Neuschreiben einen Abschnitt im Datenexport oder einen Grund in
`EXPORT_EXCLUDED_TABLES` (`server/account-export.ts`): `tests/guards/account-export-coverage.test.ts` liest die Tabellen
aus dieser Datei und schlägt sonst an.

## Testabdeckung

`npm run test:coverage` führt dieselben Tests wie `npm run test` mit dem V8-Anbieter
aus (`@vitest/coverage-v8`, Block `coverage` in `vitest.config.ts`), schreibt
`coverage/` (gitignored) und danach eine Tabelle je Verzeichnis
(`scripts/coverage-summary.mjs`, aus Treffern und Gesamtzahlen gerechnet, nicht
aus Mittelwerten). `include` ist `src/**`, damit auch Dateien zählen, die kein Test
lädt. Ein Lauf dauert gut drei Minuten. Unter der Tabelle stehen Zahl und Liste der
Dateien bei 0 % der Anweisungen.

**Eine Messung, keine Schranke (#221).** Es gibt keine `thresholds`; die CI wird
von einer Zahl nie rot. Der Job `coverage` in `ci.yml` läuft neben `verify`
(keine längere Wartezeit), seine Schritte dürfen scheitern, der Bericht liegt
14 Tage als Artefakt `coverage` am Lauf, die Tabelle steht in dessen
Zusammenfassung. Eine Ratsche (Zweige je Verzeichnis nicht unter dem Basiswert
minus 2 Punkte) ist die nächste Stufe und eine Entscheidung von Kasum; der
Basiswert steht hier, damit es sie geben kann.

**Basiswert vom 2026-11-01** (240 Testdateien, 3 465 Tests, Windows, Commit
`fd9e84d` plus diese Änderung):

| Verzeichnis | Dateien | Zeilen | Anweisungen | Zweige | Funktionen |
|---|---:|---:|---:|---:|---:|
| `src/server/` | 59 | 92,5 % | 91,0 % | 87,8 % | 90,4 % |
| `src/app/api/` | 20 | 95,4 % | 94,5 % | 90,9 % | 94,6 % |
| `src/app/` (Seiten, ohne api) | 78 | 24,7 % | 24,4 % | 9,5 % | 15,5 % |
| `src/features/` | 114 | 82,0 % | 79,3 % | 74,2 % | 78,7 % |
| `src/shared/` | 80 | 90,8 % | 90,2 % | 86,6 % | 85,9 % |
| `src/shell/` | 13 | 86,9 % | 84,8 % | 80,7 % | 76,6 % |
| Rest (`middleware.ts`, heute `proxy.ts`, und `instrumentation.ts`) | 2 | 70,6 % | 63,2 % | 66,7 % | 33,3 % |
| **Gesamt** | 366 | 83,1 % | 81,6 % | 77,0 % | 76,6 % |

Was die Zahlen sagen und was nicht:

- Für die Bereiche, die Geld, Geheimnisse und Ratenlimit tragen, ist der Basiswert
  hoch (`src/server/` 87,8 %, `src/app/api/` 90,9 % der Zweige). Die Seiten unter
  `src/app/` sind kaum durch Vitest erreicht (Zweige 9,5 %): sie laufen in den
  Browser-Smoketests, die diese Messung nicht sieht.
- Am dünnsten in `src/server/`: `project.ts` (0 von 15 Zweigen), `session.ts` (0 von
  10) und `cli-login/store.ts` (0 von 20) laufen nur gemockt oder über die Browser-Tests, kein
  Vitest-Test führt sie aus.
- Die drei komplexesten Funktionen (Issue #221): `run-chat-turn.ts` 23 von 26 Zweigen
  (seit dem Umbau vom 2026-11-01 kleiner geschnitten), Webhook-Route 56 von 63,
  Gedächtnis-Route 42 von 48. Welche Zweige fehlen, zeigt `vitest run --coverage` mit
  dem Reporter `html` (`--coverage.reporter=html`, danach `coverage/index.html`); sie
  als einzelne Aufgaben aufzunehmen ist der nächste Schritt, aber noch nicht getan.
- V8 misst Zweige aus der Blockabdeckung der Laufzeit, nicht aus dem Quelltext. Ein
  bis zwei Punkte Unterschied zwischen zwei Läufen sind kein Befund (nicht gemessen, wie
  stark sie schwanken), ein Verzeichnis, das um zehn fällt, schon.

## Projektstruktur

Details und Layer-Regeln: [CLAUDE.md](../CLAUDE.md).

```
src/
  app/            NUR Routing. (marketing) = öffentlich, (app) = eingeloggt,
                  (auth) = Login/Signup, api/ = Route-Handler.
  features/       Vertikale Schnitte, je components/ hooks/ lib/:
                  auth · chat · marketing · projects · prompts · settings
  shell/          App-Rahmen (Sidebar, Mobile-Nav, Command-Palette)
  server/         Nie im Browser (`import "server-only"`): security/, brain/,
                  http/, supabase/, llm/, env.ts, byok.ts
  shared/         Von überall nutzbar: ui/ brand/ motion/ providers/ lib/
tests/
  guards/         Repo-weite Invarianten (Kontrast, Schichtgrenzen, Routen, SEO, …)
supabase/
  migrations/     SQL-Schema (RLS, Grants, gehärtete Funktionen)
```

## Projekt-Gedächtnis (AI Project Brain)

Ein Projekt kann Dateien tragen (README, `package.json`, Lockfile, `tsconfig`,
`next.config`, SQL, API-Dokus, Screenshots) und ein öffentliches
GitHub-Repository. Einmal analysieren, und PromptPrinter kennt danach
Framework, Sprache, Architektur, Datenbank, Design-System, Coding-Style und
Konventionen — jeder Chat des Projekts trägt das automatisch mit, der Stack
muss nie wieder erklärt werden.

Der Kern ist die Ökonomie dahinter: die Rohdateien wanderten vorher bei *jedem*
Chat-Zug erneut in den Systemprompt, damit das Modell den Stack jedes Mal aufs
Neue ableitet. Jetzt passiert das einmal, und was mitreist, ist ein
2500-Zeichen-Block. Das Datei-Budget sinkt dadurch von 12000 auf 6000 Zeichen —
unterm Strich weniger Kontext pro Zug bei mehr Wissen.

- Analyse: [`src/server/brain/`](../src/server/brain) (GitHub-Import, Destillation)
- Quellensammlung: [`src/features/projects/lib/brain-sources.ts`](../src/features/projects/lib/brain-sources.ts)
- Injektion: [`src/features/projects/lib/project-context.ts`](../src/features/projects/lib/project-context.ts)
- Route: `POST/DELETE /api/projects/[id]/brain`
- Tabelle: `project_brains` (Migration 0037), bewusst nur mit `select`-Grant —
  geschrieben wird ausschliesslich serverseitig, sonst könnte sich jeder sein
  „analysiertes" Ergebnis aus der Browser-Konsole schreiben.

**GitHub-Kontingent und `GITHUB_TOKEN`.** Der Import braucht zwei Anfragen an
`api.github.com` je Analyse (Metadaten, Dateibaum), die Dateiinhalte kommen vom
Raw-CDN und zählen nicht mit. Ohne Token gilt das Limit von 60 Anfragen pro Stunde
und IP, also 30 Analysen, und auf einer geteilten Server-IP teilen sich alle
Nutzer es (am 05.10.2026 gegen `octocat/Hello-World` und dieses Repository
gemessen: zwei zählende Anfragen je Import, die zehn bis vierzehn Raw-Anfragen
ohne `x-ratelimit`-Header). Mit einem Token ohne Scopes sind es 5000 pro Stunde
(GitHub → Settings → Developer settings → Fine-grained tokens, nur öffentliche
Repositories, keine Berechtigungen), gesetzt als `GITHUB_TOKEN`.

Ob er in Produktion greift, steht im Log: jede Anfrage an `api.github.com` schreibt
`brain.github_quota` mit `authenticated`, `limit` und `remaining` (nie den Token
selbst). Mit Token steht dort `limit: 5000`, ohne `limit: 60`. Ist das Kontingent
aufgebraucht, kommt zusätzlich `brain.github_rate_limited` als Warnung (geht an
den Alarm-Webhook, wenn einer gesetzt ist).

**Keine Embeddings, und das ist eine Entscheidung, kein Rückstand.** Das Gedächtnis
ist ein rund 2 KB großes, destilliertes Artefakt, das ohnehin bei jedem Zug vollständig
mitreist: es gibt nichts zu *finden*, also nichts abzurufen. Die Rohquellen sind auf 20
Dateien plus 14 Repo-Dateien gedeckelt und werden zum Analysezeitpunkt einmal gelesen,
nicht pro Zug durchsucht. pgvector würde eine Extension, einen Embedding-Anbieter
(keiner der vier verdrahteten Anbieter ist dafür angebunden), eine Chunking-Pipeline und
Retrieval-Latenz pro Zug kosten, für ein Korpus, das vollständig ins Budget passt.
**Erst dann neu bewerten,** wenn ein Projekt Quellen tragen soll, die *nicht* mehr
komplett destillierbar sind (ganze Codebasen statt Manifeste, oder Chat-Verläufe als
durchsuchbares Archiv). (Entscheidung vom 2026-08-03, Wortlaut im
[Changelog](CHANGELOG-2026.md), Block "Projekt-Gedächtnis".)

## Anbieter-Ausfall (Failover auf Gemini)

Fällt Z.ai länger aus, ist der Chat für jeden ohne eigenen Key tot, wenn nichts
umschaltet. Mit **beiden** Server-Keys (`ZAI_API_KEY` und `GEMINI_API_KEY`) tut es
[`src/server/llm-failover.ts`](../src/server/llm-failover.ts). Ohne `GEMINI_API_KEY`
bleibt alles wie bisher.

**Wann umgeschaltet wird.** Nur nach den drei Versuchen von `llm-retry.ts`, nur bei
einem Ausfall (Netzabbruch, 408/425/5xx, 429 ohne Guthaben-Text, oder 30 Sekunden
ohne erstes Textstück), nie bei 400/401/403/404/422, leerer Antwort oder
aufgebrauchtem Guthaben (das soll jemand sehen, nicht still auf eine teurere
Rechnung umleiten), nie bei einem Zug mit eigenem Key (BYOK), und bei einem Stream
nur, solange noch kein Textstück beim Nutzer angekommen ist.

**Leistungsschalter.** Drei gescheiterte Züge in Folge innerhalb von zwei Minuten
öffnen ihn (Redis, gilt für alle Instanzen). Dann gehen die Züge 60 Sekunden direkt
zu Gemini, statt erst dreimal gegen den toten Anbieter zu laufen. Danach versucht
ein Zug Z.ai wieder: gelingt er, ist der Schalter zu, scheitert er, ist er sofort
wieder offen. Fällt Redis aus, gilt er als zu (wie bisher zuerst Z.ai).

**Kosten.** Laut Preis-Übersicht (Stand 03.09.2026) kostet `gemini-3.5-flash`
$1,50/$9,00 je Million Tokens gegen $0,20/$1,10 bei `glm-4.5-air`, also etwa das
Achtfache: ein Zug mit 6k rein und 1,5k raus rund $0,0225 statt $0,0029. Darum ein
eigenes Tagesbudget (`LLM_FAILOVER_DAILY_CALLS`, Vorgabe 200 Züge, rund $4,50). Jeder
Zug zählt außerdem weiter einmal gegen `LLM_DAILY_CALL_BUDGET`.
Ist das Failover-Budget aufgebraucht, laufen keine Züge mehr auf Gemini.

**Datenschutz.** Im Ausfall gehen Nachrichten, Anhänge und Projektdateien an Google.
Der Key muss deshalb aus einem Projekt mit **aktivierter Abrechnung** stammen: auf
dem Gratis-Tarif darf Google Prompts zur Produktverbesserung nutzen, auf der
bezahlten Stufe nicht (Stand der Gemini-API-Bedingungen 2026-04-28: im EWR, der Schweiz
und Großbritannien gelten die Regeln der bezahlten Stufe für alle Dienste, auch für den
Gratis-Kontingent, außerhalb nicht). **Seit 2026-10-17 nennt die Datenschutzerklärung
Gemini nicht mehr als Ausweich-Anbieter**, weil es keinen `GEMINI_API_KEY` gibt und der
Failover aus ist. Wer den Key wieder setzt, ergänzt vorher in Ziffer 4 (eigener Eintrag) und
Ziffer 5 (USA-Liste) Google Gemini (Google Ireland Ltd. / Google LLC), sonst stimmt der Text
nicht. Wortlaut des früheren Eintrags: Git-Verlauf von `datenschutz/page.tsx`, Stand
2026-10-15. Ob die Formulierung alle Fälle trägt (Anhänge, Projektdateien), sollte
juristisch angesehen werden.

**Was du im Log siehst.** `llm.retry` (jeder Wiederholungsversuch), `llm.failover`
(Warnung, geht an den Alarm-Webhook: `from`, `to`, `reason`, `attempts`),
`llm.breaker_open` (Warnung) und `llm.breaker_closed`,
`spend_guard.failover_budget_exhausted` (Warnung). `chat.turn` und
`chat.turn_failed` tragen den Anbieter, auf dem der Zug WIRKLICH lief (`provider`).

**Zeitlimit.** Jeder Antwort-Strom hat drei Grenzen, auch ohne Gemini-Key. Je Versuch: bis zum ersten
Textstück (Z.ai 30 Sekunden, `ZAI_FIRST_CHUNK_TIMEOUT_MS` in `llm/zai.ts`; eigener Endpunkt 60; die SDK-Wege zu
Anthropic, OpenAI und Gemini 90, `llm/chat.ts`), danach 45 Sekunden Leerlauf, mit jedem Textstück neu. Je Zug,
über Wiederholungen, Wartezeiten und den Wechsel auf Gemini hinweg: 270 Sekunden (`turnDeadline` in
`llm/http.ts`), und spätestens 285 Sekunden nach Beginn der Anfrage, vor `maxDuration` der Route (300 Sekunden).
`LLM_STREAM_IDLE_TIMEOUT_MS` und `LLM_STREAM_TOTAL_TIMEOUT_MS` ändern Leerlauf und Gesamtgrenze, die
Gesamtgrenze nur bis 285 Sekunden. Läuft eine Frist ab, endet der Zug mit einem Fehler, den die Route meldet und
nach dem sie aufräumt.

**Abschlussgrund.** Jeder Weg wertet aus, warum ein Strom endet (`llm/finish.ts`). Ist die Antwort an der
Ausgabegrenze abgeschnitten oder ohne Abschluss beendet (bei Z.ai und den SDKs ohne Abschlussgrund, bei fremden
Endpunkten ohne `finish_reason` und ohne `[DONE]`), bleibt sie, `done` trägt `truncated`, und der Chat zeigt an ihr
„Gekürzt“, bis die Seite neu geladen wird. Ein Inhaltsfilter oder ein Fehler, den der Anbieter im Strom meldet,
endet wie jeder Fehler: nichts wird gespeichert, Gratis-Zug und Tagesbudget gehen zurück. Ein `network_error` von
Z.ai vor dem ersten Wort zählt als Ausfall (neuer Versuch, dann Failover).

**Aktivieren.** `GEMINI_API_KEY` (bezahlte Stufe) in Vercel setzen, neu deployen.
Ohne Key tut der Code nichts. Geprüft ist er mit simulierten Ausfällen
(`llm-failover.test.ts`, `llm.test.ts`), **nicht** gegen den echten Gemini-Dienst.

## Anhänge im Chat

Ein „+" im Composer hängt Fotos (PNG, JPG, WebP) und Text-, Code- oder
Konfigurationsdateien an eine Nachricht, bis zu vier. Die Anhänge bleiben im Chat
und gehen bei späteren Antworten erneut mit, soweit sie ins Modell-Budget passen.

- Grenzen an einer Stelle: [`src/shared/lib/chat-limits.ts`](../src/shared/lib/chat-limits.ts)
- Prüfen, ablegen, nachschlagen: [`src/features/chat/lib/attachment-store.ts`](../src/features/chat/lib/attachment-store.ts)
- Fotos ohne Metadaten: [`image-metadata.ts`](../src/features/chat/lib/image-metadata.ts) nimmt Exif (Aufnahmeort,
  Gerät, Zeit), XMP, IPTC, Kommentare und alles hinter dem Ende des Bildes heraus, ohne neu zu kodieren: im Browser
  vor dem Hochladen (`prepare-attachment.ts`) und im Server vor dem Speichern (`attachment-validation.ts`). Was
  bleibt, steht in einer Positivliste (Farbprofil, Transparenz, Animation, Pixeldichte), aus Exif bei JPEG nur die
  Drehung. Was sich nicht vollständig zerlegen lässt, kodiert der Browser über das Canvas neu, der Server weist es
  ab. Fotos, die vorher gespeichert wurden, tragen ihre Metadaten weiter (Changelog 2026-11-26). Testbilder mit
  GPS-Daten: `tests/support/images/`, erzeugt mit dem `sharp`, das Next mitbringt.
- Was beim Modell ankommt (Budget, Kürzen): [`attachment-model.ts`](../src/features/chat/lib/attachment-model.ts), [`model-history.ts`](../src/features/chat/lib/model-history.ts)
- Tabelle `message_attachments` und privater Bucket `chat-attachments`: **Migration 0045**.
  Der Bucket hat bewusst **keine insert-Policy**, geschrieben wird nur in `/api/chat`
  über den Service-Role-Client, nachdem Magic Bytes, Kodierung, Grössen und das
  Speicherkontingent (100 MB je Konto) geprüft sind. Das Kontingent zählt die Objekte im Ordner des Kontos
  (**Migration 0063**), auch solche ohne Zeile: sie belegen Speicher, bis sie weg sind (unten).
- **Reihenfolge beim Deploy: erst Migration 0045 anwenden, dann den Code.** Läuft
  der Code ohne die Migration, geht der Chat weiter (Verlauf ohne Anhänge), aber
  jede Nachricht MIT Anhang scheitert mit "konnte nicht gespeichert werden".
- Z.ai: ein Zug, dessen Verlauf ein Bild trägt, läuft auf dem sehenden Modell
  (`ZAI_VISION_MODEL`, Default `glm-4.6v`) statt auf `glm-4.5-air`. Teurer, aber nur
  für Züge mit Bild.
- Verwaiste Objekte im Bucket (ein Aufräumschritt, der nach dem Löschen scheiterte):
  `node scripts/reconcile-project-files-storage.mjs --bucket=chat-attachments`, siehe
  „Verwaiste Dateien im Speicher".

## Verwaiste Dateien im Speicher

Storage-Objekte kaskadieren nicht mit ihrer Zeile. Wer Zeilen löscht (ein Chat, ein Projekt, ein Konto,
ersetzte Nachrichten), entfernt die Objekte erst danach und lässt sich davon nie aufhalten: scheitert dieser
Schritt, bleibt ein Objekt ohne Zeile im Bucket. Das kostet Speicher, sonst nichts, die Buckets sind privat.
Beim Löschen eines Kontos räumt die Route die Ordner des Kontos in beiden Buckets ganz, auch Objekte ohne
Zeile. Was dabei nicht durchgeht, steht als `account.*_cleanup_partial` oder `account.*_cleanup_failed` im Log;
die Route löscht erst das Konto und entfernt danach die Dateien, ein Fehler dabei lässt also nur Objekte
zurück, nie ein Konto ohne seine Dateien.

[`scripts/reconcile-project-files-storage.mjs`](../scripts/reconcile-project-files-storage.mjs) findet sie
und entfernt sie auf Wunsch. Es liest den Service-Role-Zugang aus `.env.local`, sonst `.env`: zeigen die
Werte dort auf die Produktion, läuft es gegen die Produktion.

| Aufruf | Wirkung |
|---|---|
| `node scripts/reconcile-project-files-storage.mjs` | listet verwaiste Objekte in `project-files` (gegen `project_files`) |
| `node scripts/reconcile-project-files-storage.mjs --bucket=chat-attachments` | dasselbe für `chat-attachments` (gegen `message_attachments`) |
| `… --delete` | entfernt danach die verwaisten Objekte, die älter als eine Stunde sind |

- **Ganz gelesen.** Bucket und Tabelle werden Seite für Seite gelesen: Storage liefert ohne Angabe 100
  Einträge, PostgREST höchstens 1000 Zeilen. Ordner haben in `list()` die `id` null, das Skript steigt in
  jeden ab.
- **Abbruch statt Raten.** Zählt die Datenbank andere Zeilen, als gelesen wurden, oder zeigt direkt vor dem
  Löschen doch eine Zeile auf eine der Waisen, war eine Liste unvollständig (Zeilen kamen während des Laufs
  dazu oder fielen weg): Exit 2, nichts gelöscht, später erneut starten.
- **Nie frische Objekte.** Was jünger als eine Stunde ist oder keinen Zeitstempel hat, wird nur gelistet:
  beim Hochladen kommt erst das Objekt, dann die Zeile.
- **Exit:** 0 fertig, 1 Fehler (falscher Aufruf, Lesen oder Löschen gescheitert), 2 abgebrochen.
- Node meldet beim Start einmal `MODULE_TYPELESS_PACKAGE_JSON`: das Skript lädt
  `src/shared/lib/storage-cleanup.ts` ohne Bundler. Ein Hinweis, kein Fehler.
- **Nicht abgedeckt:** der Bucket `avatars`. Er hat keine Tabelle mit Pfaden, hochladen lässt sich dort
  nichts mehr (Migration 0048), das Löschen eines Kontos räumt `{uid}/avatar` mit ab.
- Geprüft gegen eine Attrappe des Clients (`tests/scripts/reconcile-project-files-storage.test.ts`), nicht
  gegen einen echten Bucket.

## Geschwindigkeitsmessung (Vercel Speed Insights)

`<SiteSpeedInsights />` im Root-Layout ([`src/shared/providers/site-speed-insights.tsx`](../src/shared/providers/site-speed-insights.tsx))
misst die Ladezeiten (Web Vitals) echter Besucher, auf den öffentlichen Seiten
genauso wie in der App. Es braucht keinen Env-Wert und keinen Schalter im Dashboard:
das Paket `@vercel/speed-insights` hängt das Skript an, Vercel stellt
`/_vercel/speed-insights/*` selbst bereit. Ansehen: Vercel → Projekt → **Speed Insights**.

- **Nur im Produktions-Build auf Vercel** (`measuresSpeed`: `NODE_ENV=production` und
  `VERCEL` gesetzt, das setzt Vercel beim Bauen und zur Laufzeit). In `npm run dev` und
  `npm run test:e2e` lädt das Paket ein Debug-Skript von `va.vercel-scripts.com`, das die
  CSP zu Recht blockiert. Ausserhalb von Vercel (`npm start`, das Docker-Image, der
  Browser-Test gegen den Produktionsaufbau) gibt es `/_vercel/…` nicht, das Skript wäre
  je Seite ein 404. Vorschau-Deployments auf Vercel sind Produktions-Builds, dort ist die
  Messung drin. Ob promptprinter.app misst: im HTML der Startseite steht der Verweis auf
  `SpeedInsightsClient`.
- **Adressen werden vor dem Senden gekürzt** ([`speed-insights-event.ts`](../src/shared/lib/speed-insights-event.ts)):
  Das Skript schickt `location.href`. Query und Fragment fallen weg (Anmeldelinks
  hängen Einmalwerte an), jede UUID im Pfad wird zu `[id]` (`/chats/<uuid>` →
  `/chats/[id]`), der Link-Code eines geteilten Prompts zu `[token]`
  (`/shared/<token>` → `/shared/[token]`; wer ihn kennt, liest den Prompt).
- **Keine CSP-Änderung**: Skript und Messwerte laufen über `'self'`. Stellt jemand
  `scriptSrc` oder `endpoint` auf einen fremden Host, muss `csp.ts` mitziehen, ein
  Test in `csp.test.ts` erinnert daran.
- **Kosten**: kostenlos auf allen Tarifen, 10.000 Ereignisse in 30 Tagen. Wird die
  Grenze erreicht, pausiert Vercel die Messung für mindestens 14 Tage, es gibt keine
  Rechnung. Der kostenlose Tarif zeigt nur den Real Experience Score und Zähler je
  Seite. Alle Core Web Vitals (LCP, INP, CLS, FCP, TTFB) gibt es erst mit Speed
  Insights Plus (nur Pro, 10 $ je Projekt und Monat plus Ereignisse). Stand der
  Vercel-Dokumentation vom 06.10.2026. Mit `sampleRate` an `<SpeedInsights />` lassen
  sich weniger Ereignisse senden.
- **Datenschutz**: genannt in der Datenschutzerklärung (Ziffern 2, 3, 4, 6) und auf
  `/cookies` (Ziffer 3). Ändert sich, was gesendet wird, beide Texte mitziehen.
- **Nicht dasselbe wie Web Analytics** (`@vercel/analytics`, Besucherzahlen und
  Herkunft). Das ist nicht eingebaut und in den Rechtstexten nicht genannt, siehe in
  `CLAUDE.md`, "Arbeitsregeln", den Punkt zu den Dependabot-PRs (Vercel-Bot-Branch).
