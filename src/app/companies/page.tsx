/**
 * Companies that posted in two or more months: three numbers, how often a
 * company posts at all, the ones that never missed a month, and a list that
 * can be searched, filtered and sorted.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { formatValue, share } from "@/components/charts/format";
import { CompanyTable, type CompanyRow } from "@/components/sections/company-table";
import { ChartCard } from "@/components/tally/chart-card";
import { Frame, PageHead } from "@/components/tally/frame";
import { previewMeta } from "@/components/site/previews";
import { SoloRows } from "@/components/tally/solo-rows";
import { CardHead, Figure, Night, Sheet, StatTile } from "@/components/tally/surface";
import { A_YEAR_OF_MONTHS, activityStrips, companiesHeadline, postingGroups, repeatCompanies, timelineKeys } from "@/lib/dashboard/companies";
import { num, text } from "@/lib/dashboard/data";
import { monthLabel } from "@/lib/dashboard/filters";
import { key } from "@/lib/dashboard/emphasis";
import { metricIndex, metrics } from "@/lib/metrics/files";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Companies",
  description: "Which companies post in the Hacker News hiring thread month after month, and how long they list the same role.",
  ...previewMeta("companies"),
};

/** How many of the newest months count as "active lately" in the list's filter. */
const LATELY = 3;

export default function CompaniesPage() {
  const rows = repeatCompanies();
  const withPage = timelineKeys();
  const months = metricIndex.months.map((entry) => entry.month);
  const ofMonths = months.length;
  const strips = activityStrips(months);
  const companies: CompanyRow[] = rows.map((row) => ({
    key: text(row.company_key),
    name: text(row.company_name),
    months: num(row.months_active),
    first: monthLabel(text(row.first_month)),
    last: monthLabel(text(row.last_month)),
    posts: num(row.job_posts),
    roles: num(row.roles),
    withPay: num(row.roles_with_pay),
    reposts: num(row.identical_reposts),
    title: text(row.longest_listed_title) || null,
    titleMonths: num(row.longest_listed_months),
    timeline: withPage.has(text(row.company_key)),
    activity: strips.get(text(row.company_key)) ?? "",
  }));
  const posting = postingGroups();
  const everyMonth = companies.filter((row) => row.months === ofMonths);
  const reposting = companies.filter((row) => row.reposts > 0).length;
  const count = (value: number) => formatValue(value, "count");
  const percent = (value: number | null) => formatValue(value, "percent");
  const ofBack = (value: number) => `${percent(share(value, companies.length))} of the companies that came back`;
  const payShare = (row: CompanyRow) => (row.roles > 0 ? `${Math.round((100 * row.withPay) / row.roles)}%` : "–");
  const [firstMonth, lastMonth] = [months[0], months[ofMonths - 1]];
  const span = firstMonth.slice(0, 4) === lastMonth.slice(0, 4) ? firstMonth.slice(0, 4) : `${firstMonth.slice(0, 4)}–${lastMonth.slice(0, 4)}`;
  // The companies of the inverse card: the ones that never missed a month, or, when there are none, the ones active in the most months.
  const steady = (everyMonth.length > 0 ? everyMonth : [...companies].sort((a, b) => b.months - a.months || b.roles - a.roles).slice(0, 3)).sort((a, b) => b.roles - a.roles).slice(0, 5);
  const steadyTitle = everyMonth.length === 0 ? "The companies that posted in the most months" : everyMonth.length === 1 ? "The one company that posted every month" : everyMonth.length <= 5 ? `The ${everyMonth.length} companies that posted every month` : `${count(everyMonth.length)} companies posted every month`;

  return (
    <Frame active="companies">
      <PageHead
        title={companiesHeadline()}
        line={`Out of ${key(count(posting.companies))} companies in ${ofMonths} monthly threads (${monthLabel(firstMonth)} to ${monthLabel(lastMonth)}), ${everyMonth.length === 0 ? "none" : count(everyMonth.length)} never missed a month and ${count(reposting)} repeated a post word for word.`}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label={`Posted in ${A_YEAR_OF_MONTHS} months or more`} value={count(posting.often)} sub={ofBack(posting.often)} />
        <StatTile label="Never missed a month" value={count(everyMonth.length)} sub={`all ${ofMonths} threads`} />
        <StatTile label="Copied a post word for word" value={count(reposting)} sub={`${ofBack(reposting)}, at least once`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <ChartCard
          metric={metrics["company-repeat-posts"]}
          title={(share(posting.once, posting.companies) ?? 0) > 50 ? "Most companies only post once" : "How often a company posts"}
          line={`Every company, by how many of the ${ofMonths} threads it posted in.`}
          className="lg:col-span-7"
          figure={<Figure value={percent(share(posting.once, posting.companies))} caption={`of the ${key(count(posting.companies))} companies posted in one month only | the other ${key(count(companies.length))} are in the list below`} />}
        >
          <SoloRows rows={posting.groups.map((group) => ({ label: group.label, value: share(group.companies, posting.companies), detail: `${count(group.companies)} of ${count(posting.companies)} companies` }))} kind="percent" unit="of companies" tone="plain" top={100} track />
        </ChartCard>

        <Night className="flex flex-col lg:col-span-5" data-reveal>
          <CardHead title={steadyTitle} line={`Roles listed, roles that show the pay, and posts repeated word for word, ${span}.`} />
          <ul className="mt-5 flex flex-1 flex-col justify-between gap-5">
            {steady.map((row) => (
              <li key={row.key}>
                {row.timeline ? (
                  <Link href={`/companies/${row.key}`} prefetch={false} className="group/name inline-flex items-baseline gap-2 font-display text-[26px] leading-tight font-head tracking-title text-ink">
                    <span className="underline decoration-line decoration-2 underline-offset-[6px] group-hover/name:decoration-accent">{row.name}</span>
                    <span aria-hidden className="text-[18px] text-ink-2 transition-colors duration-150 group-hover/name:text-accent">→</span>
                  </Link>
                ) : (
                  <span className="font-display text-[26px] leading-tight font-head tracking-title text-ink">{row.name}</span>
                )}
                <p className="num mt-1.5 text-[13px] leading-snug text-ink-2">
                  {count(row.roles)} roles · {payShare(row)} show the pay · {count(row.reposts)} identical {row.reposts === 1 ? "repost" : "reposts"}
                </p>
                {row.title && (
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-2">
                    Listed the longest: {row.title}, {row.titleMonths} {row.titleMonths === 1 ? "month" : "months"}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Night>
      </div>

      <Sheet className="mt-4">
        <CardHead title={`Every company that posted again, ${span}`} line="A name with an arrow opens that company's posts and roles. These are patterns in the threads, not a verdict on a company." />
        <div className="mt-5">
          <CompanyTable
            companies={companies}
            ofMonths={ofMonths}
            yearStarts={months.flatMap((month, position) => (position > 0 && month.endsWith("-01") ? [position] : []))}
            lately={{ months: LATELY, label: `Active since ${monthLabel(months[Math.max(0, ofMonths - LATELY)])}` }}
            often={A_YEAR_OF_MONTHS}
          />
        </div>
      </Sheet>
    </Frame>
  );
}
