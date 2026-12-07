import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { AI_TOOL_USE } from "../../src/lib/extraction/schema";
import { formatPath } from "./ground-truth";

/** The AI building blocks that count as technologies (evals/LABELING.md, "Tech stack"). */
export const AI_BLOCKS = ["RAG", "MCP", "AI Agents", "Evals"] as const;

/**
 * A field check: a few extra posts labelled on one or two fields only, for a
 * field the eval posts cannot measure because too few of them state it.
 * These posts are never in ground-truth.json.
 */
const fieldCheckSchema = z.strictObject({
  name: z.string().regex(/^[a-z0-9-]+$/),
  about: z.string().min(1),
  cases: z
    .array(
      z.strictObject({
        id: z.number().int().positive(), // HN comment ID
        ai_tool_use: z.enum(AI_TOOL_USE),
        ai_blocks: z.array(z.enum(AI_BLOCKS)),
        evidence: z.string().min(1), // the words in the post that decide the label
      }),
    )
    .min(1),
});

export type FieldCheck = z.infer<typeof fieldCheckSchema>;

export function fieldCheckPath(name: string): string {
  return path.join(process.cwd(), "evals", "field-checks", `${name}.json`);
}

export function loadFieldCheck(name: string): FieldCheck {
  const filePath = fieldCheckPath(name);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`${filePath} could not be read as JSON: ${(error as Error).message}`);
  }
  const result = fieldCheckSchema.safeParse(parsed);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  ${formatPath(issue.path) || "(file)"}: ${issue.message}`);
    throw new Error(`${filePath} is not a valid field check:\n${lines.join("\n")}`);
  }
  if (result.data.name !== name) throw new Error(`${filePath} says its name is "${result.data.name}".`);
  const ids = result.data.cases.map((item) => item.id);
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (repeated.length > 0) throw new Error(`${filePath} lists a post twice: ${repeated.join(", ")}`);
  return result.data;
}
