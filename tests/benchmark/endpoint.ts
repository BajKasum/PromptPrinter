import { failoverEnabled } from "@/server/llm-failover";
import { llmConfig, type LlmOverride } from "@/server/llm";

// Which endpoint a command talks to. Keys come from the environment only: no option takes one, so none ends up in a shell history.

export type Endpoint = { provider: string; model: string; override?: LlmOverride };

const MODEL_VARIABLE: Record<string, string> = {
  zai: "ZAI_MODEL",
  gemini: "GEMINI_MODEL",
  endpoint: "LLM_MODEL",
  anthropic: "ANTHROPIC_MODEL",
  openai: "OPENAI_MODEL",
};
const KEY_VARIABLE = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY" } as const;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

/** The way of a person's own key. `defaults` names the model when neither the option nor the environment does. */
function ownKeyEndpoint(provider: string, model: string | undefined): Endpoint {
  if (provider === "custom") {
    const chosen = model ?? required("LLM_MODEL");
    const override = { provider, apiKey: process.env.LLM_API_KEY?.trim() ?? "", baseUrl: required("LLM_BASE_URL"), model: chosen } as const;
    return { provider, model: chosen, override };
  }
  if (provider !== "anthropic" && provider !== "openai" && provider !== "gemini") {
    throw new Error(`Unknown provider "${provider}". Use anthropic, openai, gemini or custom, or leave it out for the server's own setting.`);
  }
  const chosen = model ?? required(MODEL_VARIABLE[provider]);
  process.env[MODEL_VARIABLE[provider]] = chosen;
  return { provider, model: chosen, override: { provider, apiKey: required(KEY_VARIABLE[provider]) } };
}

/**
 * Without a provider the endpoint the app itself would use (ZAI_API_KEY, GEMINI_API_KEY, or LLM_BASE_URL for a local model). The
 * model is written back to the environment, because that is where src/server/llm reads it.
 */
export function resolveEndpoint(options: { provider?: string; model?: string }): Endpoint {
  if (options.provider) return ownKeyEndpoint(options.provider, options.model);
  if (failoverEnabled()) {
    throw new Error("ZAI_API_KEY and GEMINI_API_KEY are both set: a failover would mix two models. Unset one of them.");
  }
  if (options.model && !llmConfig()) process.env.LLM_MODEL = options.model;
  const config = llmConfig();
  if (!config) throw new Error("No model is configured. Set ZAI_API_KEY, GEMINI_API_KEY, or LLM_BASE_URL with LLM_MODEL.");
  if (options.model) process.env[MODEL_VARIABLE[config.provider]] = options.model;
  return { provider: config.provider, model: options.model ?? config.model };
}
