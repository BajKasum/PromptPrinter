-- PromptPrinter — tags for saved prompts (#557)
-- Run AFTER 0065_explicit_table_privileges.sql and BEFORE the code that reads the tables.
--
-- An account's own coloured labels, several on one prompt. Two tables instead of a column on saved_prompts: a tag is renamed,
-- recoloured and deleted in one place, and taking a tag off or putting it on neither touches `outputs` nor creates a version (0061).
--
-- The owner stands in both tables. The composite foreign keys let a link only join a tag and a prompt of the same account, whoever
-- writes it; row-level security comes on top.
--
-- `color` is a key, not a colour value: the interface translates it into design tokens (shared/lib/prompt-tags.ts).
--
-- Limits: 50 tags per account (function from 0051), 10 tags per prompt (function below). The numbers also stand in
-- shared/lib/plans.ts, tests/guards/account-ceilings.test.ts keeps them equal.
--
-- Undo: drop table public.saved_prompt_tags, public.prompt_tags; drop function public.enforce_tags_per_prompt();
--   alter table public.saved_prompts drop constraint saved_prompts_id_user_id_key;
--
-- Repeatable: if not exists, drop before create.

-- The target of the composite foreign key. `id` alone is unique already, so no existing row can violate this.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saved_prompts_id_user_id_key') then
    alter table public.saved_prompts add constraint saved_prompts_id_user_id_key unique (id, user_id);
  end if;
end;
$$;

-- ─── The tags of an account ────────────────────────────────────────────────
create table if not exists public.prompt_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  color text not null check (color in ('neutral', 'accent', 'success', 'warning', 'destructive')),
  created_at timestamptz not null default now(),
  constraint prompt_tags_id_user_id_key unique (id, user_id)
);

-- "Work" and "work" would be two tags nobody can tell apart.
create unique index if not exists prompt_tags_user_name_key on public.prompt_tags (user_id, lower(name));

alter table public.prompt_tags enable row level security;

revoke all on public.prompt_tags from anon, authenticated;
-- The owner of a tag never changes, so the update is limited to these two columns.
grant select, insert, delete on public.prompt_tags to authenticated;
grant update (name, color) on public.prompt_tags to authenticated;

drop policy if exists prompt_tags_owner on public.prompt_tags;
create policy prompt_tags_owner on public.prompt_tags
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ─── Which tag is on which prompt ──────────────────────────────────────────
create table if not exists public.saved_prompt_tags (
  prompt_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (prompt_id, tag_id),
  constraint saved_prompt_tags_prompt_fkey foreign key (prompt_id, user_id)
    references public.saved_prompts (id, user_id) on delete cascade,
  constraint saved_prompt_tags_tag_fkey foreign key (tag_id, user_id)
    references public.prompt_tags (id, user_id) on delete cascade
);

-- For the filter and for deleting a tag; the primary key covers the prompt's side.
create index if not exists saved_prompt_tags_tag_idx on public.saved_prompt_tags (tag_id, user_id);
create index if not exists saved_prompt_tags_user_idx on public.saved_prompt_tags (user_id);

alter table public.saved_prompt_tags enable row level security;

revoke all on public.saved_prompt_tags from anon, authenticated;
-- A link is put on or taken off, never changed.
grant select, insert, delete on public.saved_prompt_tags to authenticated;

-- One policy per granted statement, like 0065.
drop policy if exists saved_prompt_tags_owner_select on public.saved_prompt_tags;
create policy saved_prompt_tags_owner_select on public.saved_prompt_tags
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists saved_prompt_tags_owner_insert on public.saved_prompt_tags;
create policy saved_prompt_tags_owner_insert on public.saved_prompt_tags
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists saved_prompt_tags_owner_delete on public.saved_prompt_tags;
create policy saved_prompt_tags_owner_delete on public.saved_prompt_tags
  for delete to authenticated using (user_id = (select auth.uid()));

-- ─── Limits ────────────────────────────────────────────────────────────────
drop trigger if exists prompt_tags_account_ceiling on public.prompt_tags;
create trigger prompt_tags_account_ceiling after insert on public.prompt_tags
  referencing new table as new_rows
  for each statement execute function public.enforce_account_ceiling('50');

-- Locks per prompt before counting, like 0051 per account: otherwise parallel inserts would pass the limit together.
create or replace function public.enforce_tags_per_prompt()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  max_tags bigint := tg_argv[0]::bigint;
  prompt uuid;
begin
  for prompt in select distinct prompt_id from new_rows order by prompt_id loop
    perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || prompt::text, 0));
    if (select count(*) from public.saved_prompt_tags where prompt_id = prompt) > max_tags then
      raise exception 'Obergrenze des Prompts erreicht: % (% Zeilen)', tg_table_name, max_tags;
    end if;
  end loop;
  return null;
end;
$$;

-- Runs only from the trigger, must never be callable via RPC (like 0051).
revoke execute on function public.enforce_tags_per_prompt() from public, anon, authenticated;

drop trigger if exists saved_prompt_tags_per_prompt on public.saved_prompt_tags;
create trigger saved_prompt_tags_per_prompt after insert on public.saved_prompt_tags
  referencing new table as new_rows
  for each statement execute function public.enforce_tags_per_prompt('10');
