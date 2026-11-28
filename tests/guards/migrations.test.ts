import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILE_NAME_CAP } from "@/features/projects/lib/context-budgets";

// Haelt die Konventionen fest, nach denen die Migrationen in diesem Projekt
// geschrieben sind (Planpunkt A-5).
//
// ─── Warum es diesen Guard gibt ────────────────────────────────────────────
// Der Anlass war ein Verdacht, der sich beim Nachmessen als FALSCH erwies, und
// das ist der eigentliche Punkt. Die Produktion fuehrt drei Migrationen, zu
// denen es keine gleichnamige Datei gibt:
//   project_files_storage_limits_fix_scoping · byok_active_provider_select_grant
//   · storage_rls_initplan_revert
// Das sieht nach Drift aus. Es ist aber keine: 0029 traegt den Scoping-Fix
// bereits im Dateitext, 0030 den Grant, 0036 den Revert — die Produktion hat
// nur mehr Zwischenschritte gesehen als das Repo Dateien hat, und spaetere
// Migrationen ueberschreiben ohnehin frueheres. Der Endzustand ist aus
// 0001 → n reproduzierbar.
//
// Festgestellt wurde das von Hand, in einem halben Dutzend Abfragen. Genau
// DAS ist die Luecke: es gab nichts, was diese Gleichwertigkeit haelt. Ein
// Schema-Abzug waere die naheliegende Antwort und die falsche — er braucht
// eine DB-Verbindung, die weder die CI noch ein frisch geklontes Repo hat,
// und waere damit genau die Sorte Artefakt, die behauptet statt zu pruefen
// (dieselbe Lehre wie beim Turnstile-Kommentar).
//
// Also stattdessen: die Eigenschaften pruefen, die eine Migration ueberhaupt
// erst reproduzierbar machen — Idempotenz und die Sicherheitsvorkehrungen,
// die dieses Projekt an jede neue Tabelle knuepft. Laeuft ohne Datenbank,
// laeuft in der CI, faellt beim Schreiben der naechsten Migration auf.
//
// Eine Eigenheit, die dabei auffiel und hier festgehalten gehoert: 0001_init
// steht NICHT in der Migrationshistorie der Produktion (die faengt bei 0002
// an). Es wurde dort vor der Verfolgung eingespielt. Fuer den Endzustand
// folgenlos, aber wer je die Supabase-CLI auf dieses Projekt ansetzt, sollte
// wissen, dass sie 0001 fuer unangewendet haelt.

const DIR = join(process.cwd(), "supabase", "migrations");

/**
 * Bewusste Ausnahmen, je mit Begruendung.
 *
 * Beide betreffen dieselbe Datei aus demselben Grund: 0001 ist die Urfassung,
 * die die Konventionen noch nicht kannte, und die beiden direkt folgenden
 * Migrationen holen genau das nach — 0002 die Rechte, 0003 die Haertung. Die
 * Ausnahmen beschreiben also Historie, keinen offenen Mangel. Sie stehen hier
 * namentlich statt als "erste Datei ueberspringen", damit eine zweite Datei
 * mit demselben Problem auffaellt.
 */
const EXEMPT_SEARCH_PATH: Record<string, string> = {
  "0001_init.sql": "0003_harden_functions.sql haertet diese Funktionen nach",
};

const EXEMPT_GRANT: Record<string, string> = {
  "0001_init.sql": "0002_grant_table_privileges.sql vergibt die Rechte nach",
};

function migrationFiles(): string[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

function read(file: string): string {
  return readFileSync(join(DIR, file), "utf8");
}

/** Kommentare raus, damit ein erklaerender Text keine Regel ausloest. */
function withoutComments(sql: string): string {
  return sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
}

/** Je Funktion die letzte Fassung über alle Migrationen: der Endzustand, den die Datenbank hat. */
function latestFunctions(): Map<string, { file: string; body: string }> {
  const latest = new Map<string, { file: string; body: string }>();
  for (const file of migrationFiles()) {
    const sql = withoutComments(read(file));
    for (const m of sql.matchAll(/create (?:or replace )?function\s+([\w.]+)\s*\([^)]*\)[\s\S]*?\bas \$\$([\s\S]*?)\$\$/gi)) {
      latest.set(m[1].toLowerCase(), { file, body: m[2] });
    }
  }
  return latest;
}

/** Namen, unter denen Trigger ihre Transition-Tabellen zeigen (`referencing old table as …`). */
function transitionTableNames(): string[] {
  const names = new Set<string>();
  for (const file of migrationFiles()) {
    for (const m of withoutComments(read(file)).matchAll(/\b(?:old|new)\s+table\s+as\s+(\w+)/gi)) {
      names.add(m[1].toLowerCase());
    }
  }
  return [...names];
}

/**
 * Abfragen einer plpgsql-Funktion, die Transition-Tabellen in einem Join lesen, ohne EXECUTE. Dynamisches SQL
 * (`execute $tag$ … $tag$`, Zeichenketten) zählt nicht, es wird bei jedem Aufruf neu geplant. Eine Abfrage endet an
 * `;` oder, als Kopf einer Schleife, an `loop`.
 */
function fixedTransitionJoins(body: string, names: string[]): string[] {
  if (names.length === 0) return [];
  const alt = names.join("|");
  const fixed = body.replace(/\bexecute\s+(\$\w*\$)[\s\S]*?\1/gi, " ").replace(/'(?:[^']|'')*'/g, "''");
  const reads = new RegExp(`\\b(?:from|join)\\s+(?:${alt})\\b`, "i");
  const commaJoin = new RegExp(`\\bfrom\\s+(?:${alt})\\b(?:\\s+(?:as\\s+)?\\w+)?\\s*,`, "i");
  return fixed
    .split(/;|\bloop\b/i)
    .filter((q) => reads.test(q) && (/\bjoin\b/i.test(q) || commaJoin.test(q)))
    .map((q) => q.replace(/\s+/g, " ").trim());
}

describe("Migrations-Konventionen", () => {
  it("nummeriert luecken- und dublettenfrei ab 0001", () => {
    const numbers = migrationFiles().map((f) => Number(f.slice(0, 4)));
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });

  // Eine Migration muss ein zweites Mal laufen duerfen, ohne zu scheitern:
  // genau das erlaubt es, einen in der Produktion schon vorhandenen Zustand
  // aus den Dateien nachzuvollziehen, statt ihn zu umgehen.
  it("legt keine Policy an, ohne sie vorher wegzuraeumen", () => {
    const offenders = migrationFiles().filter((file) => {
      const sql = withoutComments(read(file));
      const creates = (sql.match(/^create policy/gim) ?? []).length;
      const drops = (sql.match(/^drop policy if exists/gim) ?? []).length;
      return creates > drops;
    });

    expect(
      offenders,
      "Diese Migrationen legen eine Policy an, ohne davor `drop policy if " +
        "exists` zu schreiben. Beim zweiten Lauf scheitern sie:\n  " +
        offenders.join("\n  ")
    ).toEqual([]);
  });

  it("legt Indizes und Tabellen nur mit `if not exists` an", () => {
    const offenders: string[] = [];
    for (const file of migrationFiles()) {
      const sql = withoutComments(read(file));
      for (const match of sql.matchAll(/^create (index|table)(?! if not exists)/gim)) {
        offenders.push(`${file}: ${match[0]}`);
      }
    }
    expect(offenders, `Nicht wiederholbar:\n  ${offenders.join("\n  ")}`).toEqual([]);
  });

  // CLAUDE.mds eigene Regel: "neue Tabellen mit Policy + Grant versehen".
  // Eine Tabelle ohne RLS ist im Supabase-Modell fuer jeden lesbar, der den
  // anon-Key hat — und der steht im Client-Bundle.
  it("schaltet fuer jede neue Tabelle RLS ein und vergibt Rechte", () => {
    const offenders: string[] = [];
    for (const file of migrationFiles()) {
      const sql = withoutComments(read(file));
      if (!/^create table/im.test(sql)) continue;
      if (!/enable row level security/i.test(sql)) offenders.push(`${file}: kein RLS`);
      if (!EXEMPT_GRANT[file] && !/^grant /im.test(sql)) offenders.push(`${file}: kein Grant`);
    }
    expect(offenders, `\n  ${offenders.join("\n  ")}`).toEqual([]);
  });

  // Security-Haertung aus 0003: ohne festes search_path kann eine Funktion
  // ueber einen untergeschobenen Schema-Pfad fremden Code ausfuehren.
  it("bindet jede Funktion an ein festes search_path", () => {
    const offenders = migrationFiles().filter((file) => {
      if (EXEMPT_SEARCH_PATH[file]) return false;
      const sql = withoutComments(read(file));
      return /create or replace function/i.test(sql) && !/set search_path/i.test(sql);
    });

    expect(
      offenders,
      `Funktion ohne festes search_path:\n  ${offenders.join("\n  ")}`
    ).toEqual([]);
  });

  // Postgres gibt CREATE FUNCTION das Recht EXECUTE an PUBLIC, und jede Rolle
  // (anon eingeschlossen) gehoert implizit dazu. Ein blosses `grant execute ...
  // to authenticated` macht die Funktion also trotzdem fuer anon aufrufbar.
  // Zweimal erst beim Nachmessen bemerkt: project_summaries() (0032) und
  // set_active_byok_provider() (0046). Hier fest: wer eine Funktion an
  // authenticated vergibt, muss sie irgendwo von PUBLIC entziehen.
  it("entzieht jeder an authenticated vergebenen Funktion das Recht von PUBLIC", () => {
    const granted = new Set<string>();
    const revokedFromPublic = new Set<string>();

    for (const file of migrationFiles()) {
      const sql = withoutComments(read(file));
      for (const m of sql.matchAll(
        /^grant\s+execute\s+on\s+function\s+([\w.]+)\s*\([^)]*\)\s+to\s+[^;]*\bauthenticated\b/gim
      )) {
        granted.add(m[1]);
      }
      for (const m of sql.matchAll(
        /^revoke\s+execute\s+on\s+function\s+([\w.]+)\s*\([^)]*\)\s+from\s+[^;]*\bpublic\b/gim
      )) {
        revokedFromPublic.add(m[1]);
      }
    }

    const offenders = [...granted].filter((fn) => !revokedFromPublic.has(fn));
    expect(
      offenders,
      "An authenticated vergeben, aber nie von PUBLIC entzogen (dann ist die " +
        "Funktion auch fuer anon aufrufbar):\n  " +
        offenders.join("\n  ")
    ).toEqual([]);
  });

  // #158: der Profilbild-Upload ist entfernt, seine Rechte sollen es auch sein. Der Guard haelt den
  // Endzustand fest, nicht nur diese Datei: keine spaetere Migration legt die Schreibrechte neu an.
  it("raeumt die Rechte des entfernten Profilbild-Uploads ab und legt sie nie wieder an", () => {
    const sql = withoutComments(read("0048_drop_avatar_upload_remnants.sql"));
    expect(sql).toMatch(/drop policy if exists avatars_owner_insert on storage\.objects/i);
    expect(sql).toMatch(/drop policy if exists avatars_owner_update on storage\.objects/i);
    expect(sql).toMatch(/set public = false\s+where id = 'avatars'/i);
    expect(sql).toMatch(/revoke update \(avatar_url\) on public\.profiles from authenticated/i);

    const later = migrationFiles().filter((f) => f > "0048");
    const regranted = later.filter((file) => {
      const text = withoutComments(read(file));
      return (
        /create policy avatars_owner_(insert|update)/i.test(text) ||
        /grant update \([^)]*avatar_url/i.test(text)
      );
    });
    expect(
      regranted,
      "Diese Migrationen vergeben die Schreibrechte am Avatar neu:\n  " + regranted.join("\n  ")
    ).toEqual([]);
  });

  // #136: ein Fremdschluessel ohne Index macht jedes Loeschen des Kontos (set null) zum Vollscan.
  it("indiziert billing_events.user_id, den Fremdschluessel auf auth.users", () => {
    const sql = withoutComments(read("0047_billing_events_user_index.sql"));
    expect(sql).toMatch(
      /create index if not exists billing_events_user_idx\s+on public\.billing_events \(user_id\)/i
    );
  });

  // #140: `generations` ist `saved_prompts`, und die Reste der Generierungs-Pipeline sind weg. Der
  // Guard haelt den Endzustand fest: keine spaetere Migration legt die alten Namen oder Spalten an.
  it("benennt generations in saved_prompts um und raeumt die Pipeline-Reste ab", () => {
    const sql = withoutComments(read("0049_saved_prompts.sql"));
    expect(sql).toMatch(/alter table public\.generations rename to saved_prompts/i);
    for (const column of ["model", "latency_ms", "tokens_in", "tokens_out"]) {
      expect(sql, column).toMatch(new RegExp(`drop column if exists ${column}\\b`, "i"));
    }
    expect(sql).toMatch(/alter table public\.projects drop column if exists status/i);
    expect(sql).toMatch(/profiles_plan_check check \(plan in \('free', 'pro'\)\)/i);
    // project_summaries() liest die neue Tabelle und behaelt ihre Rechte.
    expect(sql).toMatch(/from public\.saved_prompts/i);
    expect(sql).not.toMatch(/from public\.generations/i);
    expect(sql).toMatch(/revoke execute on function public\.project_summaries\(\) from public/i);

    const later = migrationFiles().filter((f) => f.slice(0, 4) > "0049");
    const revived = later.filter((file) =>
      /(create|alter) table (if not exists )?public\.generations\b|add column (if not exists )?(model|latency_ms|tokens_in|tokens_out)\b/i.test(
        withoutComments(read(file))
      )
    );
    expect(revived, "Diese Migrationen holen Altes zurueck:\n  " + revived.join("\n  ")).toEqual([]);
  });

  // Anmeldung der Kommandozeile per Geraete-Code: die Tabelle gehoert allein dem Server. Ein Recht fuer
  // anon oder authenticated machte aus dem Geraete-Code (nur als Hash gespeichert) und der Freigabe etwas,
  // das ein Nutzer aus der Browser-Konsole selbst setzen koennte.
  it("haelt cli_device_requests fuer den Browser zu: RLS, keine Rechte, Hash, kurze Frist", () => {
    const sql = withoutComments(read("0050_cli_device_requests.sql"));
    expect(sql).toMatch(/alter table public\.cli_device_requests enable row level security/i);
    expect(sql).toMatch(/revoke all on public\.cli_device_requests from anon, authenticated/i);
    expect(sql).toMatch(/grant select, insert, update, delete on public\.cli_device_requests to service_role/i);
    // Kein Grant an anon, authenticated oder public, in keiner Zeile.
    expect(sql).not.toMatch(/^grant[^;]*\bto\b[^;]*\b(anon|authenticated|public)\b/gim);
    // Die Policy erlaubt dem Browser nichts.
    expect(sql).toMatch(/for all to anon, authenticated\s+using \(false\)\s+with check \(false\)/i);
    // Der Geraete-Code liegt nur als SHA-256 vor, die Frist ist zehn Minuten.
    expect(sql).toMatch(/device_code_hash text not null unique/i);
    expect(sql).toMatch(/device_code_hash ~ '\^\[0-9a-f\]\{64\}\$'/i);
    expect(sql).toMatch(/expires_at timestamptz not null default now\(\) \+ interval '10 minutes'/i);
    // pending hat keinen Nutzer, jede Entscheidung hat einen.
    expect(sql).toMatch(/\(status = 'pending'\) = \(user_id is null\)/i);
  });

  // Versionen gespeicherter Prompts: nur die Datenbank schreibt sie. Ein Schreibrecht fuer authenticated oder den
  // Server machte den Verlauf faelschbar, ein Trigger ohne Vergleich des Texts legte bei jedem Umbenennen eine an.
  it("haelt saved_prompt_versions nur zum Anhaengen, geschrieben allein vom Trigger", () => {
    const sql = withoutComments(read("0061_saved_prompt_versions.sql"));
    expect(sql).toMatch(/alter table public\.saved_prompt_versions enable row level security/i);
    expect(sql).toMatch(/revoke all on public\.saved_prompt_versions from anon, authenticated, service_role;/i);
    expect(sql).toMatch(/^grant select on public\.saved_prompt_versions to authenticated, service_role;$/im);
    // Genau eine Policy auf der Tabelle, nur zum Lesen, nur eigene Zeilen.
    const policies = [...sql.matchAll(/create policy \w+ on public\.saved_prompt_versions\s+([^;]*);/gi)];
    expect(policies).toHaveLength(1);
    expect(policies[0][1]).toMatch(/^for select to authenticated\s+using \(\(select auth\.uid\(\)\) = user_id\)$/i);
    // Die Funktion schreibt als Eigentuemer, festes search_path, fuer niemanden aufrufbar.
    const fn = sql.slice(sql.indexOf("create or replace function public.log_saved_prompt_versions()"));
    expect(fn).toMatch(/^create or replace function public\.log_saved_prompt_versions\(\)\s+returns trigger\s+language plpgsql\s+security definer\s+set search_path = ''/i);
    expect(sql).toMatch(/revoke execute on function public\.log_saved_prompt_versions\(\) from public, anon, authenticated;/i);
    // Ein Update legt nur bei geaendertem Text eine Version an, Umbenennen nicht.
    expect(fn).toMatch(/join old_rows o on o\.id = n\.id\s+where n\.outputs->>'prompt' is distinct from o\.outputs->>'prompt'\s+\$sql\$;/i);
    // Beide Einfuegungen per EXECUTE: ein je Verbindung behaltener Plan aus einem Aufruf mit einer Zeile machte ein
    // Update ueber viele Prompts um ein Vielfaches langsamer (Kommentar in der Migration).
    expect(fn.slice(0, fn.indexOf("end;\n$$;")).match(/execute \$sql\$\s+insert into public\.saved_prompt_versions/gi)).toHaveLength(2);
    expect(sql).toMatch(/create trigger saved_prompts_version_log_insert after insert on public\.saved_prompts\s+referencing new table as new_rows\s+for each statement execute function public\.log_saved_prompt_versions\(\);/i);
    expect(sql).toMatch(/create trigger saved_prompts_version_log_update after update on public\.saved_prompts\s+referencing old table as old_rows new table as new_rows\s+for each statement execute function public\.log_saved_prompt_versions\(\);/i);
    // Bestand als Version 1, und eine Version geht mit ihrem Prompt.
    expect(sql).toMatch(/select p\.id, p\.user_id, 1, coalesce\(p\.outputs->>'prompt', ''\), p\.created_at\s+from public\.saved_prompts p/i);
    expect(sql).toMatch(/foreign key \(prompt_id, user_id\)\s+references public\.saved_prompts \(id, user_id\) on delete cascade/i);

    const later = migrationFiles().filter((f) => f.slice(0, 4) > "0061");
    const writable = later.filter((file) =>
      /grant [^;]*\b(insert|update|delete|all)\b[^;]* on (table )?public\.saved_prompt_versions/i.test(
        withoutComments(read(file))
      )
    );
    expect(writable, "Diese Migrationen vergeben Schreibrechte am Verlauf:\n  " + writable.join("\n  ")).toEqual([]);
  });

  // plpgsql behält den Plan einer festen Abfrage je Verbindung, geplant beim ersten Aufruf mit den Zeilenzahlen der
  // Transition-Tabellen dieses Aufrufs. War das ein Befehl über eine Zeile, verbindet derselbe Plan später Tausende
  // Zeilen Zeile für Zeile (gemessen für 0062: ein Update über 5 000 Prompts um ein Vielfaches langsamer). Ein Join
  // über Transition-Tabellen läuft deshalb per EXECUTE, das jeden Aufruf neu plant. Geprüft wird die letzte Fassung
  // jeder Funktion, ältere Migrationen bleiben, wie sie liefen.
  it("erkennt einen festen Join über Transition-Tabellen und lässt EXECUTE durch", () => {
    const names = ["new_rows", "old_rows"];
    const loopHead = "for a in select distinct n.user_id from new_rows n join old_rows o on o.id = n.id order by 1 loop";
    expect(fixedTransitionJoins(`begin ${loopHead} perform 1; end loop; end;`, names)).toHaveLength(1);
    expect(fixedTransitionJoins("insert into t select n.id from new_rows n, old_rows o where o.id = n.id;", names)).toHaveLength(1);
    expect(fixedTransitionJoins("insert into t select n.id from public.x x join new_rows n on n.id = x.id;", names)).toHaveLength(1);
    expect(fixedTransitionJoins("for a in execute $sql$ select n.user_id from new_rows n join old_rows o on o.id = n.id $sql$ loop", names)).toEqual([]);
    expect(fixedTransitionJoins("for a in select distinct user_id from new_rows order by user_id loop", names)).toEqual([]);
    expect(fixedTransitionJoins("select count(*) from public.saved_prompts s join public.projects p on p.id = s.project_id;", names)).toEqual([]);
  });

  // 0062 ändert an der Byte-Grenze beim Ändern nur, wie die Schleife ihre Konten findet. Sperre, Summe, Meldung,
  // security invoker, search_path, Rechte und Trigger bleiben wie in 0058.
  it("plant die Byte-Grenze beim Ändern per EXECUTE und ändert sonst nichts an 0058", () => {
    const fn = (file: string): string => {
      const sql = withoutComments(read(file));
      const start = sql.indexOf("create or replace function public.enforce_saved_prompts_bytes_on_update()");
      expect(start, file).toBeGreaterThan(-1);
      return sql.slice(start, sql.indexOf("$$;", start) + 3).replace(/\s+/g, " ");
    };
    const before = fn("0058_saved_prompts_ceiling_on_update.sql");
    const after = fn("0062_saved_prompts_ceiling_execute.sql");
    expect(after).toMatch(/for account in execute \$sql\$ select distinct n\.user_id from new_rows n join old_rows o .* \$sql\$ loop/);
    expect(after.replace(/execute \$sql\$ (.*?) \$sql\$ loop/, "$1 loop")).toBe(before);

    const sql = withoutComments(read("0062_saved_prompts_ceiling_execute.sql"));
    expect(sql).toMatch(/^revoke execute on function public\.enforce_saved_prompts_bytes_on_update\(\) from public, anon, authenticated;$/im);
    expect(sql).not.toMatch(/\b(create|drop) trigger\b/i);
  });

  it("liest Transition-Tabellen in einem Join nur per EXECUTE", () => {
    const names = transitionTableNames();
    expect(names).toEqual(expect.arrayContaining(["new_rows", "old_rows"]));
    const offenders = [...latestFunctions()].flatMap(([fn, { file, body }]) =>
      fixedTransitionJoins(body, names).map((q) => `${fn} (${file}): ${q}`)
    );
    expect(
      offenders,
      "Feste Abfrage mit Join über Transition-Tabellen (per EXECUTE schreiben, siehe 0061 und 0062):\n  " +
        offenders.join("\n  ")
    ).toEqual([]);
  });

  // #379: Welche Rechte anon und authenticated haben, steht ganz in den Migrationen. Ohne `revoke all` gälten die
  // Standardrechte der Datenbank, die je nach Installation mehr geben, als die Policies sollen.
  it("entzieht jeder Tabelle in einer Migration alle Rechte von anon und authenticated", () => {
    const all = migrationFiles().map((file) => withoutComments(read(file))).join("\n");
    const tables = new Set([...all.matchAll(/^create table if not exists public\.(\w+)/gim)].map((m) => m[1]));
    for (const [, from, to] of all.matchAll(/alter table public\.(\w+) rename to (\w+)/gi)) {
      tables.delete(from);
      tables.add(to);
    }
    for (const [, dropped] of all.matchAll(/^drop table if exists public\.(\w+)/gim)) tables.delete(dropped);
    const revoked = new Set(
      [...all.matchAll(/^revoke all on (?:table )?public\.(\w+) from ([^;]+);/gim)]
        .filter(([, , roles]) => /\banon\b/.test(roles) && /\bauthenticated\b/.test(roles))
        .map((m) => m[1])
    );
    expect(tables.size).toBeGreaterThan(10);
    expect(
      [...tables].filter((table) => !revoked.has(table)).sort(),
      "Tabellen ohne `revoke all on public.<tabelle> from anon, authenticated`"
    ).toEqual([]);
  });

  it("vergibt in 0065 je Tabelle genau die Rechte der App, ohne Policy for all", () => {
    const sql = withoutComments(read("0065_explicit_table_privileges.sql")).replace(/\s+/g, " ");
    const grants = [...sql.matchAll(/grant (.+?) on public\.(\w+) to ([^;]+);/g)].map(
      ([, rights, table, role]) => `${table} ${role}: ${rights}`
    );
    expect(grants.sort()).toEqual(
      [
        "conversations authenticated: select, insert, update, delete",
        "message_attachments authenticated: select",
        "messages authenticated: select, insert, delete",
        "profiles authenticated: select",
        "profiles authenticated: update (display_name, settings, about_me)",
        "project_brains authenticated: select",
        "project_files authenticated: select, insert, delete",
        "projects authenticated: select, insert, update, delete",
        "saved_prompts authenticated: select, insert, delete",
        "saved_prompts authenticated: update (outputs)",
        "user_api_keys authenticated: select (id, user_id, provider, label, base_url, model, created_at, is_active)",
      ].sort()
    );
    expect(sql).not.toMatch(/create policy \w+ on public\.\w+ for all/);
    for (const table of ["project_files", "project_brains", "user_api_keys"]) {
      expect(sql).toContain(`drop policy if exists ${table}_owner on public.${table};`);
    }
  });

  // #377: Chats darf der Browser löschen, ihre Dateien bleiben liegen. Zählte das Kontingent Zeilen, wäre es damit frei.
  it("zählt das Anhang-Kontingent über die Objekte im eigenen Ordner", () => {
    const fn = latestFunctions().get("public.attachment_bytes_used");
    expect(fn?.body).toMatch(
      /from storage\.objects o\s+where o\.bucket_id = 'chat-attachments'\s+and o\.name like \(select auth\.uid\(\)\)::text \|\| '\/%'/
    );
    expect(fn?.body).not.toContain("message_attachments");
    const sql = withoutComments(read(fn!.file));
    expect(sql).toMatch(/security invoker/i);
    expect(sql).toMatch(/^revoke execute on function public\.attachment_bytes_used\(\) from public, anon;$/im);
  });

  // #378: Name, Typ und Pfad einer Projektdatei schreibt der Browser.
  it("begrenzt die Textspalten von project_files wie der Code den Namen im Kontext", () => {
    const sql = withoutComments(read("0064_project_file_text_limits.sql"));
    expect(sql).toContain(`check (char_length(name) between 1 and ${FILE_NAME_CAP})`);
    expect(sql).toContain("check (char_length(mime) <= 255)");
    expect(sql).toContain("check (char_length(storage_path) <= 1024)");
  });

  it("fuehrt keine Ausnahme, die es nicht mehr braucht", () => {
    const stale = [
      ...Object.keys(EXEMPT_SEARCH_PATH).filter((file) => {
        const sql = withoutComments(read(file));
        return !/create or replace function/i.test(sql) || /set search_path/i.test(sql);
      }),
      ...Object.keys(EXEMPT_GRANT).filter((file) => {
        const sql = withoutComments(read(file));
        return !/^create table/im.test(sql) || /^grant /im.test(sql);
      }),
    ];
    expect(stale, `Ueberfluessige Ausnahmen: ${stale.join(", ")}`).toEqual([]);
  });
});
