-- 0065: Welche Rechte anon und authenticated an den Tabellen haben, steht ganz in den Migrationen (#379).
--
-- Die älteren Tabellen vergeben nur, was erlaubt sein soll, und verlassen sich darauf, dass die Datenbank neuen
-- Tabellen von sich aus nichts für anon und authenticated gibt. Das stimmt in Produktion und im lokalen Stack
-- (supabase/roles.sql), aber nicht in jeder Installation: mit solchen Standardrechten dürfte authenticated etwa das
-- eigene Projekt-Gedächtnis schreiben oder den Pfad einer Projektdatei umbiegen. Hier wird je Tabelle erst alles
-- entzogen, dann genau das vergeben, was die App braucht. Die übrigen Tabellen entziehen seit ihrer Anlage selbst.
--
-- Wo eine Policy for all mehr erlaubte als die Rechte, gibt es je erlaubtem Befehl eine.
--
-- Wiederholbar. Rückgängig braucht es nicht: die Rechte sind die, die 0002 bis 0060 vergeben.

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, settings, about_me) on public.profiles to authenticated;

revoke all on public.projects from anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;

revoke all on public.conversations from anon, authenticated;
grant select, insert, update, delete on public.conversations to authenticated;

revoke all on public.messages from anon, authenticated;
grant select, insert, delete on public.messages to authenticated;

revoke all on public.saved_prompts from anon, authenticated;
grant select, insert, delete on public.saved_prompts to authenticated;
grant update (outputs) on public.saved_prompts to authenticated;

revoke all on public.project_files from anon, authenticated;
grant select, insert, delete on public.project_files to authenticated;

revoke all on public.project_brains from anon, authenticated;
grant select on public.project_brains to authenticated;

revoke all on public.message_attachments from anon, authenticated;
grant select on public.message_attachments to authenticated;

revoke all on public.user_api_keys from anon, authenticated;
grant select (id, user_id, provider, label, base_url, model, created_at, is_active)
  on public.user_api_keys to authenticated;

-- ─── project_files ─────────────────────────────────────────────────────────
-- Lesen, anlegen, löschen; geändert wird eine Zeile nie (der Datei-Trigger prüft nur beim Anlegen).
drop policy if exists project_files_owner on public.project_files;
drop policy if exists project_files_owner_select on public.project_files;
create policy project_files_owner_select on public.project_files
  for select using ((select auth.uid()) = user_id);

drop policy if exists project_files_owner_insert on public.project_files;
create policy project_files_owner_insert on public.project_files
  for insert with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_files.project_id and p.user_id = (select auth.uid())
    )
  );

drop policy if exists project_files_owner_delete on public.project_files;
create policy project_files_owner_delete on public.project_files
  for delete using ((select auth.uid()) = user_id);

-- ─── project_brains ────────────────────────────────────────────────────────
-- Der Browser liest, geschrieben wird vom Server (Service-Role, an RLS vorbei).
drop policy if exists project_brains_owner on public.project_brains;
drop policy if exists project_brains_owner_select on public.project_brains;
create policy project_brains_owner_select on public.project_brains
  for select using ((select auth.uid()) = user_id);

-- ─── user_api_keys ─────────────────────────────────────────────────────────
-- Wie 0060: geschrieben wird vom Server.
drop policy if exists user_api_keys_owner on public.user_api_keys;
drop policy if exists user_api_keys_owner_select on public.user_api_keys;
create policy user_api_keys_owner_select on public.user_api_keys
  for select using ((select auth.uid()) = user_id);
