-- 0063: Das Kontingent für Chat-Anhänge zählt die Objekte im Speicher, nicht die Zeilen (#377).
--
-- Chats und Nachrichten darf der Browser direkt löschen (0009, 0040). Die Zeilen in message_attachments gehen per
-- Kaskade mit, die Objekte im Bucket chat-attachments nicht. Über Zeilen gezählt, gäbe jedes Löschen über die Data
-- API das Kontingent frei, während die Dateien liegen bleiben. Gezählt wird deshalb alles im Ordner des Kontos, wie
-- bei project-files (0051). security invoker: die Auswahl-Policy des Buckets (0045) zeigt jedem nur seinen Ordner.
--
-- Ein verwaistes Objekt zählt damit gegen sein Konto, bis es weg ist (scripts/reconcile-project-files-storage.mjs
-- --bucket=chat-attachments, docs/SETUP.md, "Verwaiste Dateien im Speicher").
--
-- Wiederholbar. Rückgängig: die Funktion aus 0045 noch einmal anlegen.

create or replace function public.attachment_bytes_used()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'chat-attachments'
    and o.name like (select auth.uid())::text || '/%'
$$;

revoke execute on function public.attachment_bytes_used() from public, anon;
grant execute on function public.attachment_bytes_used() to authenticated;
