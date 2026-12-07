import Anthropic from "@anthropic-ai/sdk";

/** Short names for the models the project uses. Cheapest first, so a problem shows up on the model that costs least. */
export const MODEL_ALIASES: Record<string, string> = {
  haiku: "claude-haiku-5-5",
  sonnet: "claude-sonnet-5-5",
  opus: "claude-opus-5-5",
  fable: "claude-fable-5-2",
};

/** "opus" becomes its model ID; an exact model ID is returned as it is. */
export function resolveModel(name: string): string {
  return MODEL_ALIASES[name] ?? name;
}

/**
 * The API client for scripts. It signs in with `ant auth login`, or with
 * ANTHROPIC_API_KEY from .env.local. Rate limits and server errors are retried
 * by the SDK itself, waiting longer each time.
 */
export function createAnthropicClient(): Anthropic {
  // An empty value in .env.local would hide the `ant auth login` sign-in from the SDK.
  for (const name of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"]) {
    if (process.env[name] === "") delete process.env[name];
  }
  return new Anthropic({ maxRetries: 6 });
}
