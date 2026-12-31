// Tags of saved prompts (migration 0066), for page, list and editor.

/** The keys the database accepts for `prompt_tags.color`. */
export const TAG_COLORS = ["neutral", "accent", "success", "warning", "destructive"] as const;
export type TagColor = (typeof TAG_COLORS)[number];

export type PromptTag = { id: string; name: string; color: TagColor };

/** As in the check of `prompt_tags.name`. */
export const TAG_NAME_MAX = 40;

/** An unknown key becomes neutral, so a colour added later does not break an older page. */
export function toPromptTags(rows: { id: string; name: string; color: string }[]): PromptTag[] {
  return rows.map(({ id, name, color }) => ({ id, name, color: TAG_COLORS.find((known) => known === color) ?? "neutral" }));
}

/** Several tags mean "all of them". */
export function hasAllTags(tagIds: string[] | undefined, wanted: string[]): boolean {
  return wanted.every((id) => tagIds?.includes(id));
}

const LISTED = "id, created_at, outputs, project_id, saved_prompt_tags(tag_id)";

/** The columns of a listed prompt. Each wanted tag is an inner join of its own, so only prompts carrying all of them remain. */
export function listedColumns(wanted: string[] = []): typeof LISTED {
  return [LISTED, ...wanted.map((_, i) => `t${i}:saved_prompt_tags!inner(tag_id)`)].join(", ") as typeof LISTED;
}

/** The conditions belonging to `listedColumns(wanted)`. */
export function whereTagged<Query>(query: Query, wanted: string[] = []): Query {
  type Chain = { eq: (column: string, value: string) => Chain };
  return wanted.reduce((chain, id, i) => chain.eq(`t${i}.tag_id`, id), query as unknown as Chain) as unknown as Query;
}

export const TAG_PARAM = "tag";

/** The tags named in the address, without foreign, deleted and repeated ones. */
export function wantedTags(asked: string | string[] | undefined, tags: PromptTag[]): string[] {
  const ids = new Set([asked ?? []].flat());
  return tags.filter((tag) => ids.has(tag.id)).map((tag) => tag.id);
}

export function taggedPath(wanted: string[]): string {
  return wanted.length ? `/prompts?${wanted.map((id) => `${TAG_PARAM}=${id}`).join("&")}` : "/prompts";
}
