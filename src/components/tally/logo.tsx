/**
 * The mark of the site: five tally marks, four strokes and the one across
 * them. The top bar and the footer draw it. The share picture draws the same
 * strokes itself (share-image.ts), because a picture cannot use a component.
 *
 * The tab of the browser and the home screen of a phone show the same mark:
 * app/favicon.ico (16, 32 and 48 pixels) and app/apple-icon.png (180 pixels,
 * with square corners, because iOS rounds them itself). Both are drawn from
 * the shapes below. At 16 pixels the four strokes are set on the pixels, one
 * wide with one between, or they blur into one block. Change the mark here and
 * those two files have to be drawn again.
 */
export function Logo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <rect width="28" height="28" rx="8" fill="var(--accent)" />
      <path d="M8.5 8v12M12.2 8v12M15.9 8v12M19.6 8v12M5.5 18.5l17-9" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </svg>
  );
}
