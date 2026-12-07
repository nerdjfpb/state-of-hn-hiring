/**
 * City names: one spelling per city.
 *
 * The model already writes most cities the same way, so this is a short list of
 * the spellings that differ in the extracted data. Keys are lower case. Add a
 * line when `pnpm normalize --review` shows a new pair.
 */
const CITY_ALIASES: Record<string, string> = {
  bengaluru: "Bangalore",
  gurgaon: "Gurugram",
  gent: "Ghent",
  "den bosch": "'s-Hertogenbosch",
  "kraków": "Krakow",
  "montréal": "Montreal",
  "zürich": "Zurich",
  "münchen": "Munich",
  "köln": "Cologne",
  "washington dc": "Washington",
  "washington, dc": "Washington",
  "washington d.c.": "Washington",
  "washington, d.c.": "Washington",
  "san francisco bay area": "Bay Area",
  "sf bay area": "Bay Area",
  "sf bay (peninsula)": "Bay Area",
  sf: "San Francisco",
  nyc: "New York",
  "new york city": "New York",
  "st louis": "St. Louis",
  "st paul": "St. Paul",
  "tysons corner": "Tysons",
};

/** The one spelling for a city, or the trimmed input when no other spelling is known. */
export function canonicalCity(city: string | null): string | null {
  if (city === null) return null;
  const clean = city.trim().replace(/\s+/g, " ");
  if (clean === "") return null;
  return CITY_ALIASES[clean.toLowerCase()] ?? clean;
}
