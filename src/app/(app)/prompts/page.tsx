import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { AnimatedMascot } from "@/shared/brand/animated-mascot";
import { FadeIn } from "@/shared/motion/fade-in";
import { ImportPrompt } from "@/features/prompts/components/import-prompt";
import { SavedPromptLibrary } from "@/features/prompts/components/saved-prompt-library";
import { createClient } from "@/server/supabase/server";
import { getSessionUser } from "@/server/session";
import { PromptTagsProvider } from "@/features/prompts/components/prompt-tags-provider";
import { TagFilter } from "@/features/prompts/components/tag-filter";
import { listedPrompts } from "@/features/prompts/lib/listed-prompts";
import { listedColumns, TAG_PARAM, wantedTags, whereTagged } from "@/shared/lib/prompt-tags";
import { OPEN_PROMPT_PARAM } from "@/shared/lib/open-prompt";
import { isSavedPromptId } from "@/shared/lib/start-from-prompt";
import { SAVED_PROMPTS_LOAD_LIMIT, splitAtLimit } from "@/shared/lib/chat-limits";
import { getLocale, getT } from "@/server/i18n";
import { plural } from "@/shared/i18n/format";
import { readPromptTags } from "@/server/prompt-tags";
import { orThrow } from "@/server/supabase/query";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getT()).meta.savedPrompts };
}

/** Heading with the import beside it, on a phone below it. */
function PageHeader({ title, line, userId }: { title: string; line: string; userId: string }) {
  return (
    <div className="mb-8 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[32px] md:text-[40px] leading-[1.05] tracking-[-0.03em] font-semibold text-foreground">{title}</h1>
        <p className="mt-1.5 text-[14px] text-secondary">{line}</p>
      </div>
      <ImportPrompt userId={userId} />
    </div>
  );
}

// The project-independent saved-prompt library (QA finding N-1, built per
// explicit product direction rather than the audit's own two proposed
// fixes): every prompt this user has ever saved, from any chat — global or
// project — in one place, newest first, findable by name later. A project's
// own /projects/[id]/results stays as the project-scoped view of the same
// underlying rows (saved_prompts); this is the unscoped one. Naming happens
// here or on that page (saved-prompt-list.tsx's inline rename), never at
// save time in the chat itself, saving stays a single zero-friction click.
//
// `?open=<id>` unfolds one prompt (shared/lib/open-prompt.ts, from the command palette). If it is older than the rows of the first
// page, it is read on its own; an id that is foreign, deleted or nonsense just shows the list.
//
// `?tag=<id>&tag=<id>` shows only prompts carrying all of these tags. The database filters, because the list loads in pages. An
// address that opens a prompt ignores the filter, which could hide just that prompt.
export default async function SavedPromptsPage({
  searchParams,
}: {
  searchParams: Promise<{ [OPEN_PROMPT_PARAM]?: string | string[]; [TAG_PARAM]?: string | string[] }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const { [OPEN_PROMPT_PARAM]: asked, [TAG_PARAM]: askedTags } = await searchParams;

  const tags = await readPromptTags(supabase, user.id);
  const wanted = asked ? [] : wantedTags(askedTags, tags);

  // Explicit user_id on top of RLS (defense in depth, same as every other
  // user-scoped query here), not project-scoped at all — that's the point.
  // Over-fetched by one (.range, not .limit) so splitAtLimit below can tell "exactly at the cap" from "there are more"; the
  // list loads the rest on request. The count names the true total above a capped list.
  const rowsRawResult = await whereTagged(
    supabase.from("saved_prompts").select(listedColumns(wanted), { count: "exact" }).eq("user_id", user.id),
    wanted
  )
    .order("created_at", { ascending: false })
    .order("id")
    .range(0, SAVED_PROMPTS_LOAD_LIMIT);
  const { data: rowsRaw, count } = orThrow(rowsRawResult, "saved_prompts");

  const { items: rows, hasMore } = splitAtLimit(
    rowsRaw ?? [],
    SAVED_PROMPTS_LOAD_LIMIT
  );
  const isOlder = hasMore && isSavedPromptId(asked) && !rows.some((row) => row.id === asked);
  const olderResult = isOlder
    ? await supabase
        .from("saved_prompts")
        .select(listedColumns())
        .eq("user_id", user.id)
        .eq("id", asked)
        .maybeSingle()
    : null;
  const older = olderResult && orThrow(olderResult, "saved_prompts").data;
  const listed = older ? [...rows, older] : rows;

  const [t, locale] = await Promise.all([getT(), getLocale()]);
  // The project per prompt: "Use as starting point" opens the new chat where the prompt was saved.
  const prompts = listedPrompts(listed, t.prompts.fallbackTitle);
  const total = plural(t.pages.results.count, hasMore ? (count ?? prompts.length) : prompts.length, locale);

  if (prompts.length === 0 && !hasMore && wanted.length === 0) {
    return (
      <div className="mx-auto max-w-[900px]">
        <FadeIn>
          <PageHeader title={t.pages.savedPrompts.title} line={t.pages.savedPrompts.subtitle} userId={user.id} />
          <div className="card-surface p-8 text-center">
            <AnimatedMascot state="waiting" size={72} priority className="mx-auto mb-3" />
            <p className="text-[14px] font-semibold text-foreground">
              {t.pages.results.noneTitle}
            </p>
            <p className="mx-auto mt-1 mb-5 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
              {t.pages.savedPrompts.noneBody}
            </p>
            <Button asChild size="sm">
              <Link href="/chats/new">
                <MessageSquare className="h-4 w-4" />
                {t.pages.results.startFirst}
              </Link>
            </Button>
          </div>
        </FadeIn>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[900px]">
      <FadeIn>
        <PageHeader
          title={t.pages.savedPrompts.title}
          line={wanted.length ? t.pages.savedPrompts.subtitle : total}
          userId={user.id}
        />
      </FadeIn>

      <FadeIn delay={0.06}>
        <PromptTagsProvider initial={tags} userId={user.id}>
          <TagFilter wanted={wanted} total={total} />
          <SavedPromptLibrary
            key={wanted.join()}
            prompts={prompts}
            userId={user.id}
            older={{ hasMore, rowsRead: rows.length, tagIds: wanted }}
            heading="h2"
          />
        </PromptTagsProvider>
      </FadeIn>
    </div>
  );
}
