import "server-only";

import { classifyLlmFailure } from "@/server/llm";

/**
 * An error for the log without anyone's text: the kind of failure instead of the original message. A provider may quote the request in
 * its error message, and nothing of a private chat may reach a log. The test run uses it for every prompt, it can't know whether the
 * prompt comes from a private chat.
 */
export function textlessError(err: unknown): Error {
  const error = new Error(`model call failed: ${classifyLlmFailure(err)}`);
  if (err instanceof Error) error.name = err.name;
  return error;
}
