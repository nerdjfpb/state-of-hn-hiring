/**
 * One company, month by month: when it posted, how many roles, and which
 * technologies it named. Only companies active in three or more months have a page.
 *
 * The 100 most active companies are built ahead of time; the others are built
 * the first time someone opens them, and kept.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatValue, share } from "@/components/charts/format";
import { previewMeta } from "@/components/site/previews";
import { ChartCard } from "@/components/tally/chart-card";
import { YearKey } from "@/components/tally/chip";
import { Frame, PageHead } from "@/components/tally/frame";
import { SoloRows } from "@/components/tally/solo-rows";
import { StatTile } from "@/components/tally/surface";
import { Toolbar } from "@/components/tally/toolbar";
import { YearColumns } from "@/components/tally/year-columns";
import { busiestTimelineKeys, companyTimeline } from "@/lib/dashboard/companies";
import { num, text } from "@/lib/dashboard/data";
import { MONTH_NAMES, monthLabel } from "@/lib/dashboard/filters";
import { yearPair } from "@/lib/dashboard/years";
import { metricIndex, metrics } from "@/lib/metrics/files";

export const ensureStatic = "navigation";
/** The whole page depends on the company in the path: see the note in src/app/[section]/[[...filters]]/page.tsx. */
export const instant = false;

export function generateStaticParams() {
  return busiestTimelineKeys(100).map((key) => ({ key }));
}

export async function generateMetadata({ params }: PageProps<"/companies/[key]">): Promise<Metadata> {
  const found = companyTimeline(decodeURIComponent((await params).key));
  if (!found) return {};
  const name = text(found.company.company_name);
  return { title: `${name}: hiring month by month`, description: `When ${name} posted in the Hacker News hiring thread, how many roles it listed and which technologies it named.`, ...previewMeta("companies") };
}

export default async function CompanyPage({ params }: PageProps<"/companies/[key]">) {
  const found = companyTimeline(decodeURIComponent((await params).key));
  if (!found) notFound();
  const { company, months } = found;
  const name = text(company.company_name);
  const metric = metrics["company-timeline"];
  const years = yearPair();

  // Roles in each month of the two years. A month the company did not post in is zero; a month the data does not have is empty.
  const known = new Set(metricIndex.months.map((entry) => entry.month));
  const byMonth = new Map(months.map((row) => [text(row.month), num(row.roles)]));
  const rolesIn = (year: string) =>
    MONTH_NAMES.map((_, position) => {
      const month = `${year}-${String(position + 1).padStart(2, "0")}`;
      return known.has(month) ? (byMonth.get(month) ?? 0) : null;
    });

  // How many of its active months name each technology.
  const named = new Map<string, number>();
  for (const row of months) for (const technology of Array.isArray(row.technologies) ? row.technologies : []) named.set(technology, (named.get(technology) ?? 0) + 1);
  const technologies = [...named].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return (
    <Frame active="companies">
      <Link href="/companies" className="mb-5 inline-block rounded-full border border-line bg-sheet px-3.5 py-1.5 text-[13px] text-ink hover:border-ink">
        All companies
      </Link>
      <PageHead title={name} line={`What ${name} posted in the Hacker News hiring thread, month by month.`} />

      <Toolbar lead={<YearKey now={years.now} before={years.before} />} />

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Months active" value={`${num(company.months_active)} of ${num(company.of_months)}`} sub={`${monthLabel(text(company.first_month))} to ${monthLabel(text(company.last_month))}`} />
        <StatTile label="Job posts" value={formatValue(num(company.job_posts), "count")} sub={`${num(company.identical_reposts)} repeat an earlier post word for word`} />
        <StatTile label="Roles listed" value={formatValue(num(company.roles), "count")} sub={`${formatValue(share(num(company.roles_with_pay), num(company.roles)), "percent")} show the pay`} />
        <StatTile label="Longest-listed role" value={`${num(company.longest_listed_months)} ${num(company.longest_listed_months) === 1 ? "month" : "months"}`} sub={text(company.longest_listed_title) || undefined} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <ChartCard
          metric={metric}
          title="Roles listed each month"
          line={`Each ${years.now} month beside the same month of ${years.before}.`}
          className="lg:col-span-12"
        >
          <YearColumns years={years} months={MONTH_NAMES} values={{ now: rolesIn(years.now), before: rolesIn(years.before) }} />
        </ChartCard>

        <ChartCard
          metric={metric}
          title="Its stack"
          line="How many of its active months name each technology."
          className="lg:col-span-5"
        >
          <SoloRows kind="count" tone="plain" unit={`of ${months.length} active months`} top={months.length} empty="Its posts name no technology." rows={technologies.slice(0, 12).map(([technology, count]) => ({ label: technology, value: count }))} />
        </ChartCard>

        <ChartCard metric={metric} title="Month by month" line="The technologies named in each month, newest first." className="lg:col-span-7">
          <ul className="flex flex-col">
            {[...months].reverse().map((row) => (
              <li key={text(row.month)} className="grid grid-cols-[5.5rem_4.5rem_1fr] gap-x-3 border-b border-line py-2.5 text-[13px] first:pt-0 last:border-0">
                <span className="font-medium whitespace-nowrap text-ink">{monthLabel(text(row.month))}</span>
                <span className="num whitespace-nowrap text-ink-2">
                  {num(row.roles)} {num(row.roles) === 1 ? "role" : "roles"}
                </span>
                <span className="text-ink-2">{Array.isArray(row.technologies) && row.technologies.length > 0 ? row.technologies.join(", ") : "none named"}</span>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>
    </Frame>
  );
}
