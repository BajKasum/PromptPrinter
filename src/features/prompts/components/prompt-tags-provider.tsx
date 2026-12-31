"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { createClient } from "@/shared/supabase/client";
import { toPromptTags, type PromptTag } from "@/shared/lib/prompt-tags";

/** Why a tag could not be written: the name is taken, the limit is reached, or anything else. */
export type TagProblem = "taken" | "full" | "failed";
export type TagDraft = Pick<PromptTag, "name" | "color">;

type PromptTags = {
  tags: PromptTag[];
  userId: string;
  create: (draft: TagDraft) => Promise<PromptTag | TagProblem>;
  /** The problem, or null when it is written. */
  update: (id: string, draft: TagDraft) => Promise<TagProblem | null>;
  remove: (id: string) => Promise<TagProblem | null>;
};

const Context = createContext<PromptTags | null>(null);

export function tagProblem(error: { code?: string }): TagProblem {
  if (error.code === "23505") return "taken";
  return error.code === "P0001" ? "full" : "failed";
}

const byName = (tags: PromptTag[]) => [...tags].sort((a, b) => a.name.localeCompare(b.name));

/** The account's tags for every card below it. Every write names the owner next to RLS. */
export function PromptTagsProvider({ initial, userId, children }: { initial: PromptTag[]; userId: string; children: ReactNode }) {
  const [tags, setTags] = useState(() => byName(initial));

  const value = useMemo<PromptTags>(
    () => ({
      tags,
      userId,
      create: async (draft) => {
        const { data, error } = await createClient()
          .from("prompt_tags")
          .insert({ ...draft, user_id: userId })
          .select("id, name, color")
          .single();
        if (error) return tagProblem(error);
        const [tag] = toPromptTags([data]);
        setTags((list) => byName([...list, tag]));
        return tag;
      },
      update: async (id, { name, color }) => {
        const { data, error } = await createClient()
          .from("prompt_tags")
          .update({ name, color })
          .eq("id", id)
          .eq("user_id", userId)
          .select("id");
        if (error) return tagProblem(error);
        if (!data.length) return "failed";
        setTags((list) => byName(list.map((tag) => (tag.id === id ? { id, name, color } : tag))));
        return null;
      },
      remove: async (id) => {
        const { error } = await createClient().from("prompt_tags").delete().eq("id", id).eq("user_id", userId);
        if (error) return tagProblem(error);
        setTags((list) => list.filter((tag) => tag.id !== id));
        return null;
      },
    }),
    [tags, userId]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Null outside the provider: the cards then show nothing about tags. */
export const usePromptTags = () => useContext(Context);
