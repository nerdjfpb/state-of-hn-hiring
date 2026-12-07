#!/bin/sh
# Cuts the Allo font file down to the characters and features the site uses.
#
#   pnpm font
#
# Why: the file in the `allo-font` package holds 1,022 glyphs (Cyrillic,
# Vietnamese, alternates for five stylistic sets, fractions, ...). A browser
# must download a font file whole, even to draw one letter of it, so the site
# serves a smaller copy. Run this again after `pnpm update allo-font`.
#
# Kept:
#   - Latin letters with the accents of western and central European languages
#     (company and city names), figures, punctuation, the euro sign
#   - arrows and the few signs the pages use (− × ≈ ✓ ▲ ▼ ...)
#   - optical size, whole (9 to 32): the letters tighten as the size grows
#   - weight from 400 to 700 only. The pages use 400, 500, 560 and 600; the
#     thin and black ends of the range cost 50 KB. Change WEIGHTS to keep more.
#   - kerning, accents, ligatures, typed arrows, raised punctuation beside
#     capitals, and digits of one width (tnum)
# Left out: Cyrillic, other alphabets, alternate letter shapes, fractions,
# superscripts. A character that is left out is drawn in the fallback font.
#
# It also makes two files for the link preview pictures (the card a chat app
# shows for a pasted link, src/components/site/preview-card.tsx). The tool that
# draws them at build time reads TTF and not WOFF2, and one fixed weight a
# file and not a range. So: allo-card-head.ttf (weight 560 at the headline
# optical size, as the headline of a page) and allo-card-text.ttf (weight 500
# at a text size), with the same characters. These two have no kerning and no
# ligatures: that tool measures a word letter by letter and then draws it with
# both, so a kerned word ("7,147", "staff") came out narrower than its box and
# left a wide gap after it.
#
# Needs Python 3. The font tool (fonttools) is installed at a fixed version into
# a folder of its own under node_modules/.cache, so it does not touch the Python
# packages of this machine. An old fonttools (4.25) fails on this font.
# The licence (SIL Open Font License) allows a changed copy, and it has to be
# kept beside the font: OFL.txt is copied with it.
set -eu

SOURCE=node_modules/allo-font/fonts/webfonts/AlloVariableFriendly.woff2
TARGET=src/components/tally/fonts
TOOLS=node_modules/.cache/font-tools
WEIGHTS=400:700
CHARACTERS="U+0020-007E,U+00A0-017F,U+0218-021B,U+02BB-02BC,U+2009-200A,U+2010-2015,U+2018-201E,U+2020-2022,U+2026,U+202F,U+2030,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2190-2199,U+21D0,U+21D2,U+21D4,U+2212,U+221E,U+2248,U+2260,U+2264-2265,U+22EF,U+25B2,U+25B4,U+25B8,U+25BC,U+25BE,U+25C2,U+25CB,U+25CF,U+2605,U+2713,U+2715"

if [ ! -x "$TOOLS/bin/pyftsubset" ]; then
  python3 -m venv "$TOOLS"
  "$TOOLS/bin/pip" install --quiet --disable-pip-version-check fonttools==4.69.1 brotli==1.2.1
fi

mkdir -p "$TARGET"

# Step 1: narrow the weight range. Step 2: keep only the characters and features listed.
"$TOOLS/bin/fonttools" varLib.instancer "$SOURCE" wght=$WEIGHTS --quiet --output "$TOOLS/allo-weights.ttf"
"$TOOLS/bin/pyftsubset" "$TOOLS/allo-weights.ttf" \
  --unicodes="$CHARACTERS" \
  --layout-features="kern,mark,mkmk,ccmp,locl,calt,case,liga,clig,tnum" \
  --name-IDs="0,1,2,3,4,5,6,13,14" \
  --notdef-outline \
  --flavor=woff2 \
  --output-file="$TARGET/allo-latin.woff2"

# The two cuts for the link preview pictures: card <name> <weight> <optical size>.
# The font tool keeps the wrapping of the file it is given, so a WOFF2 source
# gives WOFF2 under any name. The source is unwrapped to plain TTF first.
"$TOOLS/bin/fonttools" ttLib.woff2 decompress "$SOURCE" --output-file "$TOOLS/allo-source.ttf"
card() {
  "$TOOLS/bin/fonttools" varLib.instancer "$TOOLS/allo-source.ttf" wght=$2 opsz=$3 --quiet --output "$TOOLS/allo-card-$1.ttf"
  "$TOOLS/bin/pyftsubset" "$TOOLS/allo-card-$1.ttf" \
    --unicodes="$CHARACTERS" \
    --layout-features="mark,mkmk,ccmp,locl" \
    --name-IDs="0,1,2,3,4,5,6,13,14" \
    --notdef-outline \
    --output-file="$TARGET/allo-card-$1.ttf"
}
card head 560 32
card text 500 16

cp node_modules/allo-font/OFL.txt "$TARGET/OFL.txt"
ls -l "$SOURCE" "$TARGET/allo-latin.woff2" "$TARGET/allo-card-head.ttf" "$TARGET/allo-card-text.ttf" | awk '{ printf "%8d bytes  %s\n", $5, $9 }'
