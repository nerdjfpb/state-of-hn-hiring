import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadReviewData } from "@/lib/eval/review-data";
import { LabelReview } from "./label-review";

export const metadata: Metadata = { title: "Label review" };

/** Reads the label file and the posts on every request, so it streams in behind the fallback. */
async function ReviewLoader() {
  const data = await loadReviewData();
  return <LabelReview data={data} />;
}

/**
 * A local tool for checking the hand-written eval labels: the post on one side,
 * the label as a form on the other. It edits a file in the repository, so it
 * only exists on a development server: this file is page.dev.tsx, and
 * next.config.ts makes that ending a page only there. The line below is a
 * second lock, should the file ever be named page.tsx again.
 */
export default function LabelReviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">Loading labels and posts…</p>}>
      <ReviewLoader />
    </Suspense>
  );
}
