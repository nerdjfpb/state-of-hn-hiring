/**
 * Loads everything the label review page shows: the labels from
 * evals/ground-truth.json and each post's text from the database.
 * Server only: it reads a file and queries Postgres.
 */
import { neon } from "@neondatabase/serverless";
import { postExtractionSchema } from "../extraction/schema";
import { htmlToText } from "../hn-text";
import { formatPath } from "./format-path";
import { loadGroundTruth } from "./ground-truth";
import type { ReviewData } from "./review";

interface PostRow {
  hn_comment_id: string;
  author: string | null;
  posted_at: string | Date | null;
  text_html: string;
}

async function loadPosts(ids: number[]): Promise<Map<number, PostRow>> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Add it to .env.local.");
  const sql = neon(connectionString);
  const rows = (await sql.query(
    "select hn_comment_id, author, posted_at, text_html from raw_posts where hn_comment_id = any($1::bigint[])",
    [ids],
  )) as PostRow[];
  return new Map(rows.map((row) => [Number(row.hn_comment_id), row] as const));
}

export async function loadReviewData(): Promise<ReviewData> {
  const groundTruth = loadGroundTruth();

  let posts = new Map<number, PostRow>();
  let postsError: string | null = null;
  try {
    posts = await loadPosts(groundTruth.cases.map((item) => item.id));
  } catch (error) {
    postsError = error instanceof Error ? error.message : String(error);
  }

  return {
    schemaVersion: groundTruth.schema_version,
    postsError,
    cases: groundTruth.cases.map((item) => {
      const parsed = postExtractionSchema.safeParse(item.expected);
      const post = posts.get(item.id);
      return {
        id: item.id,
        url: item.url,
        threadMonth: item.thread_month,
        tags: item.tags,
        status: item.status,
        split: item.split,
        notes: item.notes,
        expected: parsed.success ? parsed.data : null,
        problems: parsed.success
          ? []
          : parsed.error.issues.map((issue) => `${formatPath(issue.path) || "(label)"}: ${issue.message}`),
        text: post ? htmlToText(post.text_html) : null,
        author: post?.author ?? null,
        postedAt: post?.posted_at ? new Date(post.posted_at).toISOString() : null,
      };
    }),
  };
}
