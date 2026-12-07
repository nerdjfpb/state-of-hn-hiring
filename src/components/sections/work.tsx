/**
 * Remote work and places: how roles can be worked, where remote roles are open
 * to, which countries and cities hire, which kinds of role are remote, and
 * visa sponsorship. This year against last year.
 *
 * The page is about the work mode itself, so it has no work mode filter (see
 * `usesScope` in lib/dashboard/filters.ts): it is cut by role only.
 *
 * The title of a card is its finding, worked out from the figures the card
 * draws (lib/dashboard/findings.ts). When the figures say too little, the
 * title is the plain name of the chart. Each line says what the shares are
 * shares of: "all roles" on the country and city cards includes the roles
 * that name no place.
 */
import { share } from "@/components/charts/format";
import { ChartCard } from "@/components/tally/chart-card";
import { Delta, toneOf } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { PairRows } from "@/components/tally/pair-bars";
import { ShiftRows } from "@/components/tally/shift-rows";
import { Figure } from "@/components/tally/surface";
import { YearLines } from "@/components/tally/year-lines";
import { filterNote, num, text, type Row } from "@/lib/dashboard/data";
import { key } from "@/lib/dashboard/emphasis";
import { MONTH_NAMES, ROLE_FAMILY_LABELS, type Filters } from "@/lib/dashboard/filters";
import { capital, cityTitle, countryTitle, inTen, monthRange, regionTitle, remoteByRoleTitle, steadyTitle, visaTitle, worldwideTitle } from "@/lib/dashboard/findings";
import { countryShort, placeInSentence, placeName } from "@/lib/dashboard/labels";
import { pointsOf, shareHeadline, yearPair, yearRanking, yearShare, type YearPair, type YearShare } from "@/lib/dashboard/years";
import { ROLE_FAMILIES } from "@/lib/extraction/schema";
import { metrics, type MetricId } from "@/lib/metrics/files";
import { percent, TopicPage, type CardProps } from "./topic-page";

/** Under this many roles in a year, a share of them is noise and a sentence makes no claim. */
const ENOUGH_ROLES = 20;

const enough = (figure: YearShare): figure is YearShare & { now: number; before: number } => figure.now !== null && figure.before !== null && Math.min(figure.of.now, figure.of.before) >= ENOUGH_ROLES;

/**
 * The headline of the page. When most remote roles are limited to a country or
 * region it says so: "51% of roles are open to remote work, but most stop at a
 * border". Otherwise it is the remote share against last year.
 */
function headline(remote: YearShare, restricted: YearShare, years: YearPair): string {
  if (enough(remote) && enough(restricted) && restricted.now > 50) return `${key(`${Math.round(remote.now)}%`)} of roles are open to remote work, but most stop at a border`;
  return shareHeadline(remote, "roles were open to remote work", `Remote work, ${years.now} against ${years.before}`);
}

/** The line under the headline: "About the same as in 2025. 7 in 10 remote roles are limited to a country or region, and 3% of all roles offer a visa." */
function headlineLine(remote: YearShare, restricted: YearShare, offers: YearShare, years: YearPair): string {
  const sentences: string[] = [];
  if (enough(remote)) {
    const [now, before] = [Math.round(remote.now), Math.round(remote.before)];
    sentences.push(now === before || Math.abs(remote.now - remote.before) < 1 ? `About the same as in ${years.before}.` : `${now > before ? "Up" : "Down"} from ${before}% in ${years.before}.`);
  }
  const limits = enough(restricted) ? `${key(capital(inTen(restricted.now)))} remote roles are limited to a country or region` : "";
  const visas = enough(offers) ? `${key(`${Math.round(offers.now)}%`)} of all roles offer a visa` : "";
  if (limits || visas) sentences.push(`${capital([limits, visas].filter(Boolean).join(", and "))}.`);
  return sentences.length > 0 ? sentences.join(" ") : "Remote, hybrid or on site. Where remote stops at a border. And the countries and cities with the most roles.";
}

/** The headline for a role. The page takes no work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function workHeadline(given: Filters): string {
  const filters = { ...given, scope: "all" };
  return headline(yearShare("work-mode", filters, "remote", "roles"), yearShare("remote-scope", filters, "restricted", "remote_roles"), yearPair());
}

export function WorkPage({ filters: given }: { filters: Filters }) {
  // The page takes no work mode; the path cannot carry one either.
  const filters = { ...given, scope: "all" };
  const years = yearPair();
  const remote = yearShare("work-mode", filters, "remote", "roles");
  const restricted = yearShare("remote-scope", filters, "restricted", "remote_roles");
  const offers = yearShare("visa-sponsorship", filters, "sponsors", "roles");
  const card = { filters, years };
  return (
    <TopicPage section="work" filters={filters} title={workHeadline(given)} line={headlineLine(remote, restricted, offers, years)}>
      <RemoteCard {...card} className="lg:col-span-7" />
      <ModeLedger {...card} className="lg:col-span-5" />
      <WorldwideCard {...card} className="lg:col-span-5" />
      <RegionsCard {...card} className="lg:col-span-7" />
      <CountriesCard {...card} className="lg:col-span-6" />
      <CitiesCard {...card} className="lg:col-span-6" />
      <RolesCard {...card} className="lg:col-span-6" />
      <VisaCard {...card} className="lg:col-span-6" />
    </TopicPage>
  );
}

/**
 * The share of roles that can be worked remotely, month by month. The year's
 * share is the first number of the card beside this one, so the large figure
 * here is the lowest and the highest month instead.
 */
function RemoteCard({ filters, years, className }: CardProps) {
  const remote = yearShare("work-mode", filters, "remote", "roles");
  return (
    <ChartCard
      metric={metrics["work-mode"]}
      title={steadyTitle(remote, remote.monthly.now, "Remote roles", "Remote roles by month")}
      line="Share of each month's roles that offer remote work."
      note={filterNote("work-mode", filters)}
      className={className}
      figure={<Figure value={monthRange(remote.monthly.now)} caption={`the lowest and the highest month of ${years.now} | ${monthRange(remote.monthly.before)} in ${years.before}`} />}
    >
      <YearLines years={years} months={MONTH_NAMES} values={remote.monthly} />
    </ChartCard>
  );
}

/** Remote, hybrid and on site, as shares of the year's roles. */
function ModeLedger({ filters, years, className }: CardProps) {
  const mode = (label: string, column: string) => {
    const figure = yearShare("work-mode", filters, column, "roles");
    return { label, now: figure.now, before: figure.before, kind: "percent" as const, change: "points" as const };
  };
  return <Ledger years={years} title="How roles split by work mode" line="Share of roles that offer each. A role can offer more than one." className={className} rows={[mode("Remote", "remote"), mode("Hybrid", "hybrid"), mode("On site", "onsite")]} />;
}

/** Where a remote role lets you live: anywhere, one region, or not said. */
function WorldwideCard({ filters, years, className }: CardProps) {
  const worldwide = yearShare("remote-scope", filters, "worldwide", "remote_roles");
  const restricted = yearShare("remote-scope", filters, "restricted", "remote_roles");
  const rows = [
    { label: "Anywhere in the world", ...worldwide },
    { label: "One country or region", ...restricted },
    { label: "Does not say", ...yearShare("remote-scope", filters, "region_not_stated", "remote_roles") },
  ];
  return (
    <ChartCard
      metric={metrics["remote-scope"]}
      title={worldwideTitle(worldwide)}
      line={enough(restricted) ? `Where a remote role lets you live. ${capital(inTen(restricted.now))} are limited to a country or region.` : "Where a remote role lets you live."}
      note={filterNote("remote-scope", filters)}
      className={className}
      figure={
        <Figure value={percent(worldwide.now)} caption={`of ${years.now} remote roles | ${percent(worldwide.before)} in ${years.before}`}>
          <Delta value={worldwide.points} kind="points" tone={toneOf(worldwide.points, true)} against={years.before} />
        </Figure>
      }
    >
      <PairRows years={years} rows={rows.map((row) => ({ label: row.label, now: row.now, before: row.before, aside: <Delta value={row.points} kind="points" against={years.before} /> }))} kind="percent" />
    </ChartCard>
  );
}

/** A ranking of places: this year's eight largest, each beside its share last year. */
function places(id: MetricId, filters: Filters, keyOf: (row: Row) => string) {
  return yearRanking(id, filters, keyOf, (row) => share(num(row.roles), num(row.of_roles)))
    .sort((a, b) => num(a.row.rank) - num(b.row.rank))
    .slice(0, 8);
}

interface PlaceCardProps extends CardProps {
  id: MetricId;
  /** The finding. Left out, the card has the plain title of its metric. */
  title?: string;
  ranked: ReturnType<typeof places>;
  name: (row: Row) => string;
}

function PlaceCard({ id, title, filters, years, className, ranked, name }: PlaceCardProps) {
  return (
    <ChartCard metric={metrics[id]} title={title} note={filterNote(id, filters)} className={className}>
      <ShiftRows years={years} rows={ranked.map((entry) => ({ label: name(entry.row), now: entry.now, before: entry.before, points: pointsOf(entry) }))} empty="No role names a place here. Try a wider role." track />
    </ChartCard>
  );
}

/** The places that remote roles with a limit name. A role open to two places counts in both. */
function RegionsCard(props: CardProps) {
  const ranked = places("remote-regions", props.filters, (row) => text(row.region));
  const [top] = ranked;
  return <PlaceCard {...props} id="remote-regions" ranked={ranked} name={(row) => placeName(text(row.region))} title={regionTitle(top && { share: top.now, of: num(top.row.of_roles), name: placeInSentence(text(top.row.region)) })} />;
}

/** The countries with the most roles tied to a place in them, as a share of all roles. */
function CountriesCard(props: CardProps) {
  const ranked = places("top-countries", props.filters, (row) => text(row.country));
  const [top] = ranked;
  return <PlaceCard {...props} id="top-countries" ranked={ranked} name={(row) => placeName(text(row.country))} title={countryTitle(top && { share: top.now, of: num(top.row.of_roles), name: placeInSentence(text(top.row.country)) })} />;
}

/** The cities with the most roles, as posts name them, as a share of all roles. */
function CitiesCard(props: CardProps) {
  const ranked = places("top-cities", props.filters, (row) => `${text(row.city)}|${text(row.country)}`);
  const title = cityTitle(
    ranked.slice(0, 3).map((entry) => ({ name: text(entry.row.city), share: entry.now })),
    num(ranked[0]?.row.of_roles),
  );
  return <PlaceCard {...props} id="top-cities" ranked={ranked} name={(row) => `${text(row.city)}, ${countryShort(text(row.country))}`} title={title} />;
}

/**
 * The share of each kind of role that offers remote work, this year beside
 * last year. The card draws every kind of role, so it does not follow the role
 * that is picked.
 */
function RolesCard({ filters, years, className }: CardProps) {
  const rows = ROLE_FAMILIES.map((family) => {
    const figure = yearShare("work-mode", { ...filters, role_family: family }, "remote", "roles");
    return { family, label: ROLE_FAMILY_LABELS[family], now: figure.now, before: figure.before, points: figure.points, of: figure.of };
  })
    .filter((row) => row.now !== null && row.of.now >= ENOUGH_ROLES)
    // Most remote first; "Other roles" is what is left over, so it goes last.
    .sort((a, b) => Number(a.family === "other") - Number(b.family === "other") || (b.now ?? 0) - (a.now ?? 0));
  return (
    <ChartCard
      metric={metrics["work-mode"]}
      title={remoteByRoleTitle(rows.filter((row) => row.family !== "other"))}
      line="Share of each kind of role that offers remote work."
      className={className}
    >
      <ShiftRows years={years} rows={rows} labels="wide" track />
    </ChartCard>
  );
}

/**
 * Roles whose post offers visa sponsorship, rules it out, or says nothing.
 * The three bars are on one scale of 0 to 100%, so a share of 3% looks like
 * 3%. The large figure and the month chart are the share that rules a visa
 * out: that is the one that moved.
 */
function VisaCard({ filters, years, className }: CardProps) {
  const visa = (column: string) => yearShare("visa-sponsorship", filters, column, "roles");
  const [offers, refuses, silent] = [visa("sponsors"), visa("does_not_sponsor"), visa("not_stated")];
  const row = (label: string, figure: YearShare) => ({ label, now: figure.now, before: figure.before, aside: <Delta value={figure.points} kind="points" against={years.before} /> });
  return (
    <ChartCard
      metric={metrics["visa-sponsorship"]}
      title={visaTitle(refuses, years)}
      line="Roles that offer a visa, or rule it out. Most say nothing."
      note={filterNote("visa-sponsorship", filters)}
      className={className}
      figure={
        <Figure value={percent(refuses.now)} caption={`of ${years.now} roles rule out visa sponsorship | ${percent(refuses.before)} in ${years.before}`}>
          <Delta value={refuses.points} kind="points" tone={toneOf(refuses.points, false)} against={years.before} />
        </Figure>
      }
    >
      <PairRows years={years} kind="percent" top={100} rows={[row("Rules it out", refuses), row("Offers a visa", offers), row("Says nothing", silent)]} />
      <h4 className="mt-5 mb-3 text-xs text-ink-2">Rules it out, by month</h4>
      <YearLines years={years} months={MONTH_NAMES} values={refuses.monthly} />
    </ChartCard>
  );
}
