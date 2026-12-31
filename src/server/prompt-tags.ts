import "server-only";

import { toPromptTags, type PromptTag } from "@/shared/lib/prompt-tags";
import type { createClient } from "@/server/supabase/server";
import { orThrow } from "@/server/supabase/query";

/** All tags of the account, at most ACCOUNT_CEILINGS.promptTags. */
export async function readPromptTags(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<PromptTag[]> {
  const result = await supabase.from("prompt_tags").select("id, name, color").eq("user_id", userId);
  return toPromptTags(orThrow(result, "prompt_tags").data ?? []);
}
