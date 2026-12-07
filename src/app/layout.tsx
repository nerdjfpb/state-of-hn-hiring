import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SITE } from "@/components/site/pages";
import { dataYears } from "@/lib/dashboard/built";
import "./globals.css";

/*
 * The typeface of the pages is Allo (components/tally/font.ts). These two are
 * what stands behind it: Geist for a character Allo does not have, Geist Mono
 * for the code-style text on the skill gap page and on "How it was built".
 * Most pages draw nothing with either, so they are not preloaded: the browser
 * fetches a file only when a page draws a character with it.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  // A link preview needs the full address of its picture. A page names only the path (/card/pay); this is put in front of it.
  metadataBase: new URL(SITE.url),
  // The first page: the name, then what the site is. The years are read from the data. Every other page: its own title, then the name.
  title: { default: `${SITE.name} — ${SITE.subject} (${dataYears()})`, template: `%s | ${SITE.name}` },
  description: "Tech hiring in numbers, from every monthly “Who is hiring?” thread on Hacker News: job posts, pay, remote work, technologies and AI, this year against last year.",
  // The one true address of each page, for a search engine: its own path on the live site ("./" is the path of the page being drawn). A link with extra words after a "?" (?utm_source=...) then counts for the page, not as a second page.
  alternates: { canonical: "./" },
};

/*
 * The two counters of Vercel, on every page. Analytics counts the visits of a
 * page, without a cookie. Speed Insights measures how fast a page was for the
 * reader who opened it. Each draws nothing and loads its script after the
 * page. Both send only from the site on Vercel: on a development server they
 * write to the console of the browser and send nothing.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
