/**
 * The one template of every link preview picture (see previews.ts): 1200 by
 * 630, the size the social sites ask for.
 *
 *   top       the mark and the name of the site, and the name of the page in a black pill
 *   middle    the headline of the page, its key words in orange, as on the page
 *   bottom    a rule, the size of the data, and the address of the site
 *
 * It is the paper of the site with type on it and no chart: a card is seen
 * small, and a small chart says nothing. A phone shows a card about 400 pixels
 * wide, a third of its size. So no text here is under 30 pixels: that is 10
 * on a phone, the smallest that can still be read.
 *
 * The picture is drawn when the site is built (app/card/[page]/route.tsx), by `ImageResponse` of Next.js.
 * That tool is not a browser. Three things follow:
 *   - it lays out with flexbox only, and every box with more than one child
 *     has to say `display: flex`;
 *   - it has no "inline" text with a coloured word in it. So the headline is
 *     a row of words that wraps, and each word carries its own colour;
 *   - it reads TTF fonts, one weight a file. `pnpm font` cuts the two files
 *     from the font of the site (scripts/subset-font.sh);
 *   - it works out the width of a word letter by letter, and then draws the
 *     word with the font's kerning and ligatures, which make it narrower. The
 *     space left over showed as a wide gap after the word ("7,147  job posts",
 *     "staff  roles"). So the two files are cut without kerning and ligatures:
 *     the width that is measured is the width that is drawn.
 * The colours are the light ones of app/tally.css, typed here because the tool
 * cannot read a stylesheet.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { plain, wordsOf } from "@/lib/dashboard/emphasis";
import { CARD_SIZE, dataLine, PREVIEWS } from "./previews";

const PAPER = "#f6f6ef";
const INK = "#000000";
const INK_2 = "#5a5a52";
const RULE = "#d8d8cc";
const ACCENT = "#ff6600";
/** The accent as headline-size text: a shade deeper, as on the pages. */
const ACCENT_DISPLAY = "#eb5600";

const FONTS = join(process.cwd(), "src", "components", "tally", "fonts");
// The files do not depend on a request, so they are read once, when this file is loaded.
const [headFont, textFont] = await Promise.all([readFile(join(FONTS, "allo-card-head.ttf")), readFile(join(FONTS, "allo-card-text.ttf"))]);

/** The size of the headline: a short one is set large, a long one still fits in three lines. */
function headlineSize(sentence: string): number {
  const letters = plain(sentence).length;
  return letters <= 30 ? 104 : letters <= 46 ? 92 : letters <= 62 ? 80 : 70;
}

/** The picture of one page. `id` is a key of PREVIEWS. */
export function previewCard(id: string): ImageResponse {
  const preview = PREVIEWS[id];
  const headline = preview.headline();
  const size = headlineSize(headline);
  const data = dataLine();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", backgroundColor: PAPER, color: INK, padding: "60px 72px 52px", fontFamily: "Allo", fontWeight: 400 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 600, letterSpacing: "-0.01em" }}>
            {/* The mark of the site: five tally marks (components/tally/logo.tsx). */}
            <svg width="56" height="56" viewBox="0 0 28 28" style={{ marginRight: 18 }}>
              <rect width="28" height="28" rx="8" fill={ACCENT} />
              <path d="M8.5 8v12M12.2 8v12M15.9 8v12M19.6 8v12M5.5 18.5l17-9" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" fill="none" />
            </svg>
            Who is hiring?
          </div>
          <div style={{ display: "flex", backgroundColor: INK, color: "#ffffff", fontSize: 30, padding: "14px 34px", borderRadius: 999 }}>{preview.tab}</div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", columnGap: size * 0.24, fontSize: size, fontWeight: 600, lineHeight: 1.06, letterSpacing: "-0.015em" }}>
          {wordsOf(headline).map((word, position) => (
            <div key={position} style={{ display: "flex" }}>
              {word.map((run, at) => (
                <span key={at} style={{ color: run.key ? ACCENT_DISPLAY : INK }}>
                  {run.text}
                </span>
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", borderTop: `2px solid ${RULE}`, paddingTop: 22, fontSize: 30, color: INK_2 }}>
          <span>{data.counts}</span>
          <span style={{ color: INK, fontWeight: 600 }}>{data.site}</span>
        </div>
      </div>
    ),
    {
      ...CARD_SIZE,
      fonts: [
        { name: "Allo", data: headFont, weight: 600, style: "normal" },
        { name: "Allo", data: textFont, weight: 400, style: "normal" },
      ],
    },
  );
}
