"use client";

/**
 * The card of the technology page where the reader picks what to see: one
 * technology across the two years, and what the same job posts also name.
 * One choice drives both halves, so they can never show two different
 * technologies.
 *
 * The numbers arrive as props from the server, already cut to the active
 * filters. Picking a technology only changes which of them are drawn: no
 * request leaves the browser.
 */
import { useState } from "react";
import { formatValue } from "@/components/charts/format";
import { Delta } from "@/components/tally/chip";
import { Select } from "@/components/tally/select";
import { SoloRows } from "@/components/tally/solo-rows";
import { Empty, Figure } from "@/components/tally/surface";
import { YearLines } from "@/components/tally/year-lines";
import type { YearPair, YearSeries } from "@/lib/dashboard/figures";

const PILL = "press rounded-full border px-3.5 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap transition-colors duration-150";

/** How many technologies have a button of their own; the rest are in the menu. */
const QUICK = 6;

export interface LookupTechnology {
  name: string;
  /** Share of the year's job posts, in percent. */
  now: number | null;
  before: number | null;
  points: number | null;
  monthly: YearSeries;
}

export interface PartnerTechnology {
  name: string;
  job_posts: number;
  partners: { name: string; together: number; pct: number }[];
}

interface ExplorerProps {
  years: YearPair;
  months: string[];
  /** Most named first. */
  technologies: LookupTechnology[];
  partners: PartnerTechnology[];
  /** "now" when the partner figures are this year's, "plain" when they span every month. */
  tone: "now" | "plain";
  /** Printed under the partners when they do not follow an active filter. */
  partnersNote?: string;
}

export function TechnologyExplorer({ years, months, technologies, partners, tone, partnersNote }: ExplorerProps) {
  const [name, setName] = useState(technologies[0]?.name ?? "");
  const chosen = technologies.find((technology) => technology.name === name) ?? technologies[0];
  if (!chosen) return <Empty>No job post names a technology here. Try a wider role or work mode.</Empty>;
  const paired = partners.find((technology) => technology.name === chosen.name);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {technologies.slice(0, QUICK).map((technology) => (
          <button
            key={technology.name}
            type="button"
            aria-pressed={technology.name === chosen.name}
            onClick={() => setName(technology.name)}
            className={`${PILL} ${technology.name === chosen.name ? "border-ink bg-ink text-sheet" : "border-line bg-well text-ink hover:border-ink"}`}
          >
            {technology.name}
          </button>
        ))}
        <div className="flex items-center gap-2 text-[13px] text-ink-2">
          <span className="pl-1">or</span>
          <Select label="Technology" value={chosen.name} options={technologies.map((technology) => ({ value: technology.name, label: technology.name }))} onChange={setName} />
        </div>
      </div>
      <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-5">
            <Figure value={formatValue(chosen.now, "percent")} caption={`of ${years.now} job posts name ${chosen.name} | ${formatValue(chosen.before, "percent")} in ${years.before}`}>
              <Delta value={chosen.points} kind="points" against={years.before} />
            </Figure>
          </div>
          <YearLines years={years} months={months} values={chosen.monthly} />
        </div>
        <div className="lg:col-span-5">
          {paired ? (
            <>
              <h4 className="mb-3 text-[13px] leading-snug text-ink-2">
                Job posts that name {chosen.name} ({formatValue(paired.job_posts, "count")} of them) also name:
              </h4>
              <SoloRows
                kind="percent"
                tone={tone}
                top={100}
                track
                unit={`of job posts that name ${chosen.name}`}
                rows={paired.partners.map((partner) => ({ label: partner.name, value: partner.pct, detail: `${formatValue(partner.together, "count")} job posts name both` }))}
              />
              {partnersNote && <p className="mt-3 text-xs leading-snug text-ink-2">{partnersNote}</p>}
            </>
          ) : (
            <Empty>Too few job posts name {chosen.name} to say what goes with it.</Empty>
          )}
        </div>
      </div>
    </div>
  );
}
