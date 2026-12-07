import { htmlToText } from "../../src/lib/hn-text";
import { createPool } from "./db";

/** The readable text of each post, by HN comment ID. Throws if an ID is not in raw_posts. */
export async function loadPostTexts(ids: number[]): Promise<Map<number, string>> {
  const pool = createPool();
  let rows: { hn_comment_id: string; text_html: string }[];
  try {
    const result = await pool.query<{ hn_comment_id: string; text_html: string }>(
      "select hn_comment_id, text_html from raw_posts where hn_comment_id = any($1::bigint[])",
      [ids],
    );
    rows = result.rows;
  } finally {
    await pool.end();
  }
  const textById = new Map(rows.map((row) => [Number(row.hn_comment_id), htmlToText(row.text_html)] as const));
  const missing = ids.filter((id) => !textById.has(id));
  if (missing.length > 0) throw new Error(`These post IDs are not in raw_posts: ${missing.join(", ")}`);
  return textById;
}
