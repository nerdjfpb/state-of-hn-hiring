/**
 * Allo, the typeface of the Tally design system (https://allo.joshpuckett.me,
 * SIL Open Font License). One family for headlines, figures and text.
 *
 * The site serves the file itself, so no visitor's browser calls another
 * server for it. The file is a cut of the one in the `allo-font` package:
 * Latin letters, the weights 400 to 700, and the features the pages use.
 * 141 KB instead of 385 KB. `pnpm font` makes it again (scripts/subset-font.sh
 * says what is kept). Optical size is whole: the letters tighten by themselves
 * at headline sizes.
 *
 * The font is declared here and not in the root layout, so only a page drawn
 * in the Tally frame asks the browser to preload it.
 */
import localFont from "next/font/local";

export const allo = localFont({
  src: "./fonts/allo-latin.woff2",
  variable: "--font-allo",
  weight: "400 700",
  display: "swap",
});
