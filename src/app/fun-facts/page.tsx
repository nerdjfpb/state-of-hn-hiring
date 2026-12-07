/**
 * Fun facts: what the job posts say that fits no other page. The page takes
 * no filters, so it is one file, built once (see components/sections/facts.tsx).
 */
import type { Metadata } from "next";
import { FactsPage } from "@/components/sections/facts";
import { previewMeta } from "@/components/site/previews";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Fun facts",
  description: "The words job posts use more and less, how high the pay goes, the years of experience asked for, and how a post asks you to apply.",
  ...previewMeta("fun-facts"),
};

export default function FunFactsPage() {
  return <FactsPage />;
}
