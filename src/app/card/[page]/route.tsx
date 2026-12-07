/**
 * The link preview pictures: /card/pay, /card/fun-facts and the others, one a
 * page (components/site/previews.ts says which, and why they are drawn here).
 *
 * `generateStaticParams` names every card, so each one is drawn when the site
 * is built and then served as a file, like the pages. Nothing is read here
 * that depends on the visitor.
 */
import { notFound } from "next/navigation";
import { previewCard } from "@/components/site/preview-card";
import { PREVIEWS } from "@/components/site/previews";

export function generateStaticParams() {
  return Object.keys(PREVIEWS).map((page) => ({ page }));
}

export async function GET(_request: Request, { params }: RouteContext<"/card/[page]">) {
  const { page } = await params;
  if (!Object.hasOwn(PREVIEWS, page)) notFound();
  return previewCard(page);
}
