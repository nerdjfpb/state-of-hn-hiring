/**
 * Neon's symbol, for the picture on "How it was built" (the database of the
 * build is a Neon Postgres).
 *
 * The shape and the two greens are Neon's own files, taken on 2026-12-07 from
 * https://neon.com/brand (neon-logomark-light-color.svg for a light
 * background, neon-logomark-dark-color.svg for a dark one), with the user's
 * OK for the download. Neon's rules, from that page:
 *
 *   - do not edit, change, distort, recolour or reconfigure the logo: so it is
 *     drawn flat and upright, never laid on a tilted face of the picture;
 *   - keep clear space around it, as wide as the symbol is high: the plate it
 *     sits on gives it that;
 *   - the symbol alone is for places with no room for the full logo.
 *
 * Do not change the path or the colours. The site is not affiliated with Neon.
 */
const SHAPE =
  "M63 0.0177909V63.5526L38.4178 42.2501V63.5526H0V0L63 0.0177909ZM7.72251 55.8389H30.6953V25.3238L55.2779 47.0476V7.72922L7.72251 7.71559V55.8389Z";

/** The symbol as part of an SVG picture: its top-left corner and its size, in the units of that picture. */
export function NeonMark({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d={SHAPE} className="fill-[#37C38F] dark:fill-[#34D59A]" />
    </svg>
  );
}
