"use server";

import { z } from "zod";
import { postExtractionSchema } from "@/lib/extraction/schema";
import { formatPath } from "@/lib/eval/format-path";
import { loadGroundTruth, saveGroundTruth } from "@/lib/eval/ground-truth";
import type { SaveCaseInput, SaveCaseResult } from "@/lib/eval/review";

const inputSchema = z.strictObject({
  id: z.number().int().positive(),
  expected: z.unknown(),
  status: z.enum(["draft", "verified"]),
  notes: z.array(z.string()),
});

/**
 * Saves one reviewed label to evals/ground-truth.json.
 *
 * A Server Function can be called by anyone who can reach the server, so it
 * refuses to run outside local development and checks everything it is sent.
 */
export async function saveCase(input: SaveCaseInput): Promise<SaveCaseResult> {
  if (process.env.NODE_ENV !== "development") {
    return { ok: false, errors: ["Labels can only be edited on a local development server."] };
  }

  const parsedInput = inputSchema.safeParse(input);
  if (!parsedInput.success) return { ok: false, errors: ["The save request was malformed."] };
  const { id, status } = parsedInput.data;

  const expected = postExtractionSchema.safeParse(parsedInput.data.expected);
  if (!expected.success) {
    return {
      ok: false,
      errors: expected.error.issues.map((issue) => `${formatPath(issue.path) || "(label)"}: ${issue.message}`),
    };
  }

  try {
    const groundTruth = loadGroundTruth();
    const item = groundTruth.cases.find((candidate) => candidate.id === id);
    if (!item) return { ok: false, errors: [`Post ${id} is not in the eval set.`] };

    item.expected = expected.data;
    item.status = status;
    item.notes = parsedInput.data.notes.map((note) => note.trim()).filter((note) => note !== "");
    saveGroundTruth(groundTruth);
    return { ok: true };
  } catch (error) {
    return { ok: false, errors: [error instanceof Error ? error.message : "The file could not be saved."] };
  }
}
