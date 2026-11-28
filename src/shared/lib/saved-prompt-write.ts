/**
 * Ändern eines gespeicherten Prompts im Browser (Umbenennen, Text bearbeiten, Wiederherstellen, neue Version aus dem
 * Chat). Titel und Text liegen zusammen in `saved_prompts.outputs`, und die Karte oder der Chat, aus dem geschrieben
 * wird, kann alt sein (zweiter Tab, anderes Gerät). Deshalb liest jedes Schreiben die Spalte frisch, ändert nur die
 * genannten Felder und schreibt nicht, wenn der Text inzwischen ein anderer ist als der, auf dem die Änderung beruht:
 * sonst käme ein überholter Text zurück, auch unter einen Link zum Teilen. Zwischen Lesen und Schreiben bleiben
 * Millisekunden; die Fassungen davor hält die Datenbank als Versionen fest (Migration 0061).
 */
import type { createClient } from "@/shared/supabase/client";
import type { Json } from "@/shared/supabase/database.types";

export type SavedPromptWrite =
  /** Geschrieben; `prompt` und `title` sind der Stand, der jetzt in der Zeile steht. */
  | { status: "written"; prompt: string; title: string | null }
  /** Der Text ist nicht mehr der erwartete: nichts geschrieben. */
  | { status: "changed" }
  /** Lesen oder Schreiben gescheitert, oder die Zeile gibt es nicht mehr. */
  | { status: "failed" };

export async function writeSavedPrompt(
  supabase: ReturnType<typeof createClient>,
  {
    id,
    userId,
    patch,
    expectedPrompt,
  }: {
    id: string;
    /** Eigentümer, für das ausdrückliche user_id neben RLS (Defense-in-depth). */
    userId: string;
    patch: { prompt?: string; title?: string };
    /** Der Text, auf dem die Änderung beruht; ohne ihn (Umbenennen) gilt der frische Text als gesetzt. */
    expectedPrompt?: string;
  }
): Promise<SavedPromptWrite> {
  const { data: row, error: readError } = await supabase
    .from("saved_prompts")
    .select("outputs")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (readError || !row) return { status: "failed" };

  const current = (row.outputs ?? {}) as Record<string, Json | undefined>;
  if (expectedPrompt !== undefined && current.prompt !== expectedPrompt) return { status: "changed" };

  const outputs = { ...current, ...patch };
  const { data, error } = await supabase
    .from("saved_prompts")
    .update({ outputs })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  // Ein Update ohne Zeile heisst: der Prompt ist inzwischen gelöscht. Dann nichts behaupten.
  if (error || !data?.length) return { status: "failed" };

  return {
    status: "written",
    prompt: typeof outputs.prompt === "string" ? outputs.prompt : "",
    title: typeof outputs.title === "string" ? outputs.title : null,
  };
}
