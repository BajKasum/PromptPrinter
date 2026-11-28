-- 0064: Längengrenzen für die Textspalten von project_files (#378).
--
-- name, mime und storage_path schreibt der Browser direkt; die übrigen solchen Spalten begrenzt 0034. Der Name geht in
-- den Kontext jedes Projekt-Chats und in die Gedächtnis-Analyse, und die Obergrenze je Konto (0051) zählt hier nur
-- Zeilen. 255 Zeichen wie message_attachments.name (0045); der Pfad der App ist {Konto}/{Projekt}/{Kennung}-{Name,
-- höchstens 120 Zeichen}.
--
-- Wiederholbar. Rückgängig: die drei Constraints löschen.

alter table public.project_files drop constraint if exists project_files_name_len;
alter table public.project_files
  add constraint project_files_name_len check (char_length(name) between 1 and 255);

alter table public.project_files drop constraint if exists project_files_mime_len;
alter table public.project_files
  add constraint project_files_mime_len check (char_length(mime) <= 255);

alter table public.project_files drop constraint if exists project_files_storage_path_len;
alter table public.project_files
  add constraint project_files_storage_path_len check (char_length(storage_path) <= 1024);
