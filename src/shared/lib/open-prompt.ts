// A link to one saved prompt: `/prompts?open=<id>` unfolds its card and scrolls to it, `/projects/<id>/results?open=<id>` does the
// same in the list of a project. The palette (shell) and the import build the address, the page and its list (features/prompts) read
// it. It carries only the id, never title or text.

export const OPEN_PROMPT_PARAM = "open";

/** Where saved prompts are listed: all of them, or those of one project. */
export function savedPromptsPath(projectId?: string): string {
  return projectId ? `/projects/${projectId}/results` : "/prompts";
}

export function openPromptHref(promptId: string, projectId?: string): string {
  return `${savedPromptsPath(projectId)}?${OPEN_PROMPT_PARAM}=${encodeURIComponent(promptId)}`;
}
