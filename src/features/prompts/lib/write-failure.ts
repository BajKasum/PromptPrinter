import type { Messages } from "@/shared/i18n/messages/de";

/**
 * Die Meldung, wenn Bearbeiten oder Wiederherstellen nicht geschrieben hat (shared/lib/saved-prompt-write.ts): anderswo
 * geändert, oder gescheitert unter dem Titel der Aktion.
 */
export function writeFailureToast(
  t: Messages,
  status: "changed" | "failed",
  failedTitle: string,
  changedBody: string
): { title: string; description: string; variant: "error" } {
  return status === "changed"
    ? { title: t.prompts.changedElsewhere, description: changedBody, variant: "error" }
    : { title: failedTitle, description: t.prompts.tryAgain, variant: "error" };
}
