import "server-only";

import { classifyLlmFailure } from "@/server/llm";

/**
 * An error for the log of a private chat: the kind of failure without the original message. A provider may quote the request in its
 * error message, and nothing of a private chat may reach a log.
 */
export function textlessError(err: unknown): Error {
  const error = new Error(`private chat: ${classifyLlmFailure(err)}`);
  if (err instanceof Error) error.name = err.name;
  return error;
}
