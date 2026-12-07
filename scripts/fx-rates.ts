/**
 * Fetches exchange rates and saves one average rate per currency per month in
 * src/lib/normalize/fx-rates.json. Normalisation reads that file to turn a
 * salary into US dollars; it never calls the network itself.
 *
 *   pnpm fx:fetch                 from January 2025 to today
 *   pnpm fx:fetch --from 2024-01  from another first month
 *
 * Source: the European Central Bank's daily reference rates, through the free
 * api.frankfurter.dev. Run it again when a new month of posts has been ingested.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

const OUTPUT = path.join("src", "lib", "normalize", "fx-rates.json");
const API = "https://api.frankfurter.dev/v1";
/** The currencies seen in the posts that the source publishes. */
const CURRENCIES = ["EUR", "GBP", "CAD", "INR", "PLN", "CHF", "AUD", "JPY", "MYR", "SGD", "SEK", "NOK", "DKK", "NZD", "BRL", "MXN", "ILS", "CZK", "HKD", "CNY", "KRW", "ZAR"];
/** Currencies the source does not publish, worked out from one it does. The Nepalese rupee is pegged to the Indian rupee. */
const PEGGED: Record<string, { to: string; unitsPerOne: number; note: string }> = {
  NPR: { to: "INR", unitsPerOne: 1.6, note: "pegged to INR at 1.6 NPR for 1 INR" },
};

interface ApiResponse {
  base: string;
  rates: Record<string, Record<string, number>>; // day -> currency -> units of the currency for 1 USD
}

async function main() {
  const fromIndex = process.argv.indexOf("--from");
  const from = fromIndex === -1 ? "2025-01" : process.argv[fromIndex + 1];
  if (!/^\d{4}-\d{2}$/.test(from ?? "")) throw new Error("--from takes a month such as 2025-01.");
  const today = new Date().toISOString().slice(0, 10);

  const response = await fetch(`${API}/${from}-01..${today}?base=USD&symbols=${CURRENCIES.join(",")}`);
  if (!response.ok) throw new Error(`The rate source answered ${response.status}.`);
  const data = (await response.json()) as ApiResponse;
  if (data.base !== "USD") throw new Error(`Expected rates against USD, got ${data.base}.`);

  // Collect the daily rates of each month, then average them.
  const daily = new Map<string, Map<string, number[]>>();
  for (const [day, rates] of Object.entries(data.rates)) {
    const month = day.slice(0, 7);
    if (month < from) continue; // the source starts on the last trading day before the range
    if (!daily.has(month)) daily.set(month, new Map());
    for (const [currency, unitsPerUsd] of Object.entries(rates)) {
      const list = daily.get(month)!.get(currency) ?? [];
      list.push(1 / unitsPerUsd); // stored as US dollars for one unit of the currency
      daily.get(month)!.set(currency, list);
    }
  }

  const months: Record<string, Record<string, number>> = {};
  for (const month of [...daily.keys()].sort()) {
    const row: Record<string, number> = {};
    for (const currency of CURRENCIES) {
      const values = daily.get(month)!.get(currency);
      if (!values) continue;
      row[currency] = Number((values.reduce((sum, value) => sum + value, 0) / values.length).toPrecision(6));
    }
    for (const [currency, peg] of Object.entries(PEGGED)) {
      if (row[peg.to] !== undefined) row[currency] = Number((row[peg.to] / peg.unitsPerOne).toPrecision(6));
    }
    months[month] = row;
  }

  const file = {
    source: "European Central Bank daily reference rates, through api.frankfurter.dev",
    fetched_on: today,
    unit: "US dollars for one unit of the currency; the average of the month's daily rates",
    derived: Object.fromEntries(Object.entries(PEGGED).map(([currency, peg]) => [currency, peg.note])),
    months,
  };
  writeFileSync(OUTPUT, `${JSON.stringify(file, null, 2)}\n`);
  const names = Object.keys(months);
  console.log(`Saved ${names.length} months (${names[0]} to ${names[names.length - 1]}) for ${CURRENCIES.length + Object.keys(PEGGED).length} currencies in ${OUTPUT}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
