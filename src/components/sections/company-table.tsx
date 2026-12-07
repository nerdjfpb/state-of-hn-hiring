"use client";

/**
 * The list of companies that posted in two or more months, with a search box,
 * three filters and a choice of order. All rows arrive with the page;
 * searching, filtering and sorting happen in the browser.
 *
 * This is a directory, so it is a table: a reader looks a company up in it.
 * A column name is a button that sorts by that column, most first; the
 * "Order by" menu does the same thing and always shows the active order.
 *
 * "Months active" is a strip with one tick for each monthly thread, filled
 * when the company posted in it. A bar would only say how many months; the
 * strip also says which ones, so a company that stopped a year ago does not
 * look like one that started last spring. The ticks are grey, because the
 * months span both years.
 *
 * On a phone the eight columns do not fit, and a table that slides sideways
 * shows two of them and hides the rest. Below `md` each company is a short
 * block instead, in the words of the black card above the list. The order is
 * picked with "Order by" there: the column names are not shown.
 */
import Link from "next/link";
import { useState } from "react";
import { Select } from "@/components/tally/select";

export interface CompanyRow {
  key: string;
  name: string;
  months: number; // months it posted in
  first: string; // "Jan 2025"
  last: string;
  posts: number;
  roles: number;
  withPay: number;
  reposts: number; // posts that repeat an earlier post of its own word for word
  title: string | null; // the title listed in the most months
  titleMonths: number;
  timeline: boolean; // true when the company has its own page
  activity: string; // one character per month of the data, oldest first: "1" posted, "0" did not
}

const payShare = (row: CompanyRow): number => (row.roles > 0 ? (100 * row.withPay) / row.roles : -1);

const ORDERS = {
  months: { label: "Months active", value: (row: CompanyRow) => row.months },
  roles: { label: "Roles listed", value: (row: CompanyRow) => row.roles },
  posts: { label: "Job posts", value: (row: CompanyRow) => row.posts },
  pay: { label: "Shows pay", value: payShare },
  reposts: { label: "Identical reposts", value: (row: CompanyRow) => row.reposts },
  titleMonths: { label: "Longest-listed role", value: (row: CompanyRow) => row.titleMonths },
} as const;
type Order = keyof typeof ORDERS;
const ORDER_OPTIONS = (Object.keys(ORDERS) as Order[]).map((id) => ({ value: id, label: ORDERS[id].label }));

type Only = "lately" | "pay" | "often";

/** From this share of roles with pay, the figure is printed in bold. */
const MOST_ROLES = 80;

const STEP = 50;
const CONTROL = "rounded-full border border-line bg-well px-3.5 py-1.5 text-[13px] text-ink placeholder:text-ink-2 hover:border-ink";
const PILL = "press rounded-full border px-3.5 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap transition-colors duration-150";
// The line under the header is a shadow and not a border: a border of a cell that sticks does not move with it.
const HEAD = "bg-sheet px-3 py-2.5 text-xs font-medium whitespace-nowrap text-ink-2 shadow-[inset_0_-1px_0_var(--line)] first:pl-0 last:pr-0 xl:sticky xl:top-0 xl:z-10";
const CELL = "px-3 py-2.5 align-top first:pl-0 last:pr-0";
// A zero is printed quieter than a figure, in the second ink: the third ink is for marks, it is too faint for small text.
const QUIET = "text-ink-2";

interface CompanyTableProps {
  companies: CompanyRow[];
  ofMonths: number;
  /** The positions in `activity` where a new year starts, for a gap in the strip. */
  yearStarts: number[];
  /** The "active lately" filter: how many of the newest months count, and its name ("Active since Oct 2026"). */
  lately: { months: number; label: string };
  /** The "many months" filter: this many months or more. */
  often: number;
}

export function CompanyTable({ companies, ofMonths, yearStarts, lately, often }: CompanyTableProps) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("months");
  const [only, setOnly] = useState<Only[]>([]);
  const [shown, setShown] = useState(STEP);

  const tests: Record<Only, { label: string; test: (row: CompanyRow) => boolean }> = {
    lately: { label: lately.label, test: (row) => row.activity.slice(-lately.months).includes("1") },
    pay: { label: "Shows pay", test: (row) => row.withPay > 0 },
    often: { label: `${often} months or more`, test: (row) => row.months >= often },
  };
  const wanted = query.trim().toLowerCase();
  const matching = companies
    .filter((row) => row.name.toLowerCase().includes(wanted) && only.every((id) => tests[id].test(row)))
    .sort((a, b) => ORDERS[order].value(b) - ORDERS[order].value(a) || a.name.localeCompare(b.name));
  const narrowed = wanted !== "" || only.length > 0;

  const toggle = (id: Only) => {
    setOnly((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
    setShown(STEP);
  };
  const sortBy = (id: Order) => {
    setOrder(id);
    setShown(STEP);
  };
  /** A column name that sorts by its column. `hint` explains the column on hover. */
  const head = (id: Order, label: string, align: "left" | "right" = "left", hint?: string) => (
    <th scope="col" aria-sort={order === id ? "descending" : "none"} className={`${HEAD} ${align === "right" ? "text-right" : ""}`}>
      <button type="button" onClick={() => sortBy(id)} title={hint ?? `Sort by ${label.toLowerCase()}, most first`} className={`group/sort inline-flex items-center gap-1 hover:text-ink ${order === id ? "text-ink" : ""} ${hint ? "cursor-help underline decoration-line decoration-dotted decoration-2 underline-offset-4" : ""}`}>
        {label}
        <span aria-hidden className={order === id ? "text-accent" : "opacity-0 transition-opacity duration-150 group-hover/sort:opacity-100"}>
          ↓
        </span>
      </button>
    </th>
  );

  /** The name of a company. It is a link when the company has a page of its own. */
  const nameOf = (row: CompanyRow) =>
    row.timeline ? (
      <Link href={`/companies/${row.key}`} prefetch={false} className="group/name inline-flex items-baseline gap-1.5">
        <span className="underline decoration-line decoration-2 underline-offset-4 group-hover/name:decoration-accent">{row.name}</span>
        <span aria-hidden className="text-ink-3 transition-colors duration-150 group-hover/name:text-accent">
          →
        </span>
      </Link>
    ) : (
      row.name
    );
  /** The strip of months, and the count beside it. */
  const monthsOf = (row: CompanyRow) => (
    <span className="num flex items-center gap-2.5 whitespace-nowrap" title={`Posted in ${row.months} of ${ofMonths} monthly threads`}>
      <span className="flex items-center gap-px" aria-hidden>
        {[...row.activity].map((mark, position) => (
          <span key={position} className={`h-3 w-[3px] rounded-[1px] ${mark === "1" ? "bg-ink-2" : "bg-line"} ${yearStarts.includes(position) ? "ml-1" : ""}`} />
        ))}
      </span>
      {row.months} of {ofMonths}
    </span>
  );
  const months = (count: number) => `${count} ${count === 1 ? "month" : "months"}`;
  const nothing = (
    <>
      {wanted ? <>No company matches &ldquo;{query}&rdquo;{only.length > 0 ? " with these filters" : ""}.</> : "No company matches these filters."} Companies that posted in only one month are not in this list.
    </>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setShown(STEP);
          }}
          placeholder="Search a company"
          aria-label="Search a company"
          // 16px on a phone: a smaller text box makes iOS zoom the page when it is touched.
          className={`${CONTROL} w-60 max-w-full max-sm:text-base max-sm:placeholder:text-[13px]`}
        />
        <div className="flex items-center gap-2 text-[13px] text-ink-2">
          <span aria-hidden>Order by</span>
          <Select label="Order by" value={order} options={ORDER_OPTIONS} onChange={sortBy} />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show only">
          {(Object.keys(tests) as Only[]).map((id) => (
            <button key={id} type="button" aria-pressed={only.includes(id)} onClick={() => toggle(id)} className={`${PILL} ${only.includes(id) ? "border-ink bg-ink text-sheet" : "border-line bg-well text-ink hover:border-ink"}`}>
              {tests[id].label}
            </button>
          ))}
        </div>
        <span className="num ml-auto text-[13px] text-ink-2" role="status">
          {matching.length.toLocaleString("en-US")} {narrowed ? `of ${companies.length.toLocaleString("en-US")} companies` : matching.length === 1 ? "company" : "companies"}
        </span>
      </div>

      <ul className="border-t border-line md:hidden">
        {matching.slice(0, shown).map((row) => {
          const pay = payShare(row);
          return (
            <li key={row.key} className="border-b border-line py-3.5 text-[13px] leading-snug text-ink-2 last:border-b-0 last:pb-0">
              <p className="text-[15px] font-medium text-ink">{nameOf(row)}</p>
              <div className="mt-2 text-ink">{monthsOf(row)}</div>
              <p className="mt-2">
                {row.first} to {row.last}
              </p>
              <p className="num mt-1">
                {row.posts} {row.posts === 1 ? "post" : "posts"} · {row.roles} {row.roles === 1 ? "role" : "roles"} · {pay < 0 ? "–" : `${Math.round(pay)}%`} show the pay · {row.reposts} identical {row.reposts === 1 ? "repost" : "reposts"}
              </p>
              {row.title && (
                <p className="mt-1">
                  Listed the longest: {row.title}, {months(row.titleMonths)}
                </p>
              )}
            </li>
          );
        })}
        {matching.length === 0 && <li className="py-8 text-center">{nothing}</li>}
      </ul>

      <div className="hidden overflow-x-auto md:block xl:overflow-visible">
        <table className="w-full min-w-[860px] border-separate border-spacing-0 text-left text-[13px]">
          <thead>
            <tr>
              <th scope="col" className={HEAD}>Company</th>
              {head("months", "Months active")}
              <th scope="col" className={HEAD}>Active span</th>
              {head("posts", "Job posts", "right")}
              {head("roles", "Roles", "right")}
              {head("pay", "Shows pay", "right", "The share of the company's roles that name a salary. Press to sort.")}
              {head("reposts", "Identical reposts", "right", "A post whose text is exactly the same, word for word, as an earlier post by the same company. Press to sort.")}
              {head("titleMonths", "Longest-listed role")}
            </tr>
          </thead>
          <tbody>
            {matching.slice(0, shown).map((row) => {
              const pay = payShare(row);
              return (
                <tr key={row.key} className="hover:bg-well [&:not(:last-child)>td]:border-b [&:not(:last-child)>td]:border-line">
                  <td className={`${CELL} font-medium text-ink`}>{nameOf(row)}</td>
                  <td className={CELL}>{monthsOf(row)}</td>
                  <td className={`${CELL} whitespace-nowrap text-ink-2`}>
                    {row.first} to {row.last}
                  </td>
                  <td className={`${CELL} num text-right`}>{row.posts}</td>
                  <td className={`${CELL} num text-right`}>{row.roles}</td>
                  <td className={`${CELL} num text-right ${pay <= 0 ? QUIET : pay >= MOST_ROLES ? "font-semibold text-ink" : ""}`}>{pay < 0 ? "–" : `${Math.round(pay)}%`}</td>
                  <td className={`${CELL} num text-right ${row.reposts === 0 ? QUIET : ""}`}>{row.reposts}</td>
                  <td className={`${CELL} text-ink-2`}>{row.title ? `${row.title} (${months(row.titleMonths)})` : "–"}</td>
                </tr>
              );
            })}
            {matching.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-ink-2">
                  {nothing}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {matching.length > shown && (
        <button type="button" onClick={() => setShown(shown + STEP)} className={`${CONTROL} mt-4 font-medium`}>
          Show {Math.min(STEP, matching.length - shown)} more
        </button>
      )}
    </div>
  );
}
