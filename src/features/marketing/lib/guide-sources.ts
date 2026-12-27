// The providers' official prompting guides that the prompting guide rests on. Every factual statement in the guide points to one of
// them; a new source is added only here. Only pages of the providers themselves (guide-sources.test.ts checks the addresses).
// `covers` says what the page is about, for the chapter "Sources".

/** The day every address below was last opened and `title` and `covers` were compared with the page. */
export const GUIDE_SOURCES_CHECKED = "2026-12-27";

export const GUIDE_SOURCES = {
  "anthropic-overview": {
    publisher: "Anthropic",
    title: "Prompt engineering overview",
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview",
    covers: "When a better prompt is the right fix, what to settle before you start, and where to find the techniques.",
  },
  "anthropic-best": {
    publisher: "Anthropic",
    title: "Prompting best practices",
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
    covers: "Anthropic's main reference: clear instructions, context, examples, XML tags, roles, long documents, output format and thinking.",
  },
  "anthropic-success": {
    publisher: "Anthropic",
    title: "Define success criteria and build evaluations",
    url: "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    covers: "How to define measurable success criteria and build tests that check a prompt against them.",
  },
  "anthropic-hallucinations": {
    publisher: "Anthropic",
    title: "Reduce hallucinations",
    url: "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations",
    covers: "Fewer invented answers: allow the model to be unsure, ground answers in direct quotes and verify claims with citations.",
  },
  "openai-guide": {
    publisher: "OpenAI",
    title: "Prompt engineering",
    url: "https://developers.openai.com/api/docs/guides/prompt-engineering",
    covers: "OpenAI's overview: message roles, structure with Markdown and XML, few-shot examples, relevant context and versions of a prompt.",
  },
  "openai-reasoning": {
    publisher: "OpenAI",
    title: "Reasoning best practices",
    url: "https://developers.openai.com/api/docs/guides/reasoning-best-practices",
    covers: "How reasoning models differ from GPT models, when to use which and how to prompt a model that reasons on its own.",
  },
  "openai-gpt5": {
    publisher: "OpenAI",
    title: "GPT-5 prompting guide (archived)",
    url: "https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide",
    covers: "Steering, following instructions, reasoning effort and metaprompting with GPT-5. OpenAI has archived it: it may describe outdated models.",
  },
  "openai-optimizer": {
    publisher: "OpenAI",
    title: "GPT-5 prompt migration with the Prompt Optimizer (archived)",
    url: "https://developers.openai.com/cookbook/examples/gpt-5/prompt-optimization-cookbook",
    covers: "Prompts compared before and after a revision, on a coding task and on financial questions. Archived: GPT-5 retired in December 2026.",
  },
  "google-strategies": {
    publisher: "Google",
    title: "Prompt design strategies",
    url: "https://aistudio.google.com/docs/prompting-strategies",
    covers: "Google's guide for Gemini: specific instructions, constraints, response format, few-shot examples, context and iterating on a prompt.",
  },
} as const;

export type GuideSourceId = keyof typeof GUIDE_SOURCES;
