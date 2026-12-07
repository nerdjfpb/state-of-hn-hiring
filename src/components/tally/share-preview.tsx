"use client";

/**
 * The preview of a share picture: a window over the page that shows the
 * picture and what can be done with it.
 *
 *   Copy image   puts the picture on the clipboard, to paste into a post or a chat
 *   Download     saves it as a file
 *   Share        opens the share sheet, where the phone or browser has one for pictures
 *
 * It is a <dialog> opened with showModal(). The browser then does the hard
 * parts: it keeps the keyboard inside the window, closes it on Escape, puts
 * it over everything else and gives the keyboard back to the share button
 * afterwards.
 *
 * The window opens at once, before the picture is made, so a press is
 * answered without a wait. Its shape is known from the size of the card, so
 * nothing jumps when the picture arrives.
 */
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";

export interface Shot {
  /** Where the window is put in the page: the frame of the site, so it has the colours of the site and not those of a black card. */
  host: HTMLElement;
  /** Width over height of the picture, worked out from the card before the picture is made. */
  ratio: number;
  /** The picture, once it is made. */
  file: File | null;
  /** The picture as an address an <img> can show. */
  url: string | null;
  /** The picture could not be made. */
  failed: boolean;
  /** This browser can put a picture on the clipboard. */
  clip: boolean;
  /** This browser has a share sheet that takes the picture. */
  sheet: boolean;
}

interface PreviewProps {
  /** The title of the card. */
  title: string;
  shot: Shot;
  /** Called when the window has closed and faded out. */
  onClosed: () => void;
}

type Said = "idle" | "copied" | "failed";

/** How long the window takes to fade out (.share-dialog in tally.css). It is taken off the page after that. */
const CLOSE_MS = 150;

const PRIMARY = "press min-w-[7.5rem] cursor-pointer rounded-full border border-ink bg-ink px-4 py-2.5 text-center text-[13px] leading-none font-medium whitespace-nowrap text-sheet aria-disabled:cursor-progress aria-disabled:opacity-40 max-sm:basis-full";
const QUIET = "press cursor-pointer rounded-full border border-line bg-sheet px-4 py-2.5 text-center text-[13px] leading-none whitespace-nowrap text-ink transition-colors duration-150 hover:border-ink aria-disabled:cursor-progress aria-disabled:opacity-40 max-sm:flex-1";

function save(file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export function SharePreview({ title, shot, onClosed }: PreviewProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const [said, setSaid] = useState<Said>("idle");
  const reset = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useId();
  const ready = shot.file !== null;

  useEffect(() => {
    const node = dialog.current;
    // The keyboard starts on the main button, not on "Close". The browser reads `autofocus` when the dialog
    // opens, and it shows the focus ring only to someone who is using the keyboard. React does not write
    // the attribute from its `autoFocus` prop, so it is set here.
    main.current?.setAttribute("autofocus", "");
    if (node && !node.open) node.showModal();
    return () => {
      clearTimeout(reset.current);
      clearTimeout(gone.current);
    };
  }, []);

  function close() {
    dialog.current?.close();
  }
  /** The dialog fills no more than its own box, so a press that lands on the dialog itself is a press on the dark around it. */
  function pressedOutside(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }
  /** Fired by the browser after close() and after Escape. The window fades out first, then leaves the page. */
  function closed() {
    clearTimeout(gone.current);
    gone.current = setTimeout(onClosed, CLOSE_MS);
  }

  async function copy() {
    if (!shot.file) return;
    clearTimeout(reset.current);
    try {
      await navigator.clipboard.write([new ClipboardItem({ [shot.file.type]: shot.file })]);
      setSaid("copied");
    } catch {
      setSaid("failed");
    }
    reset.current = setTimeout(() => setSaid("idle"), 2200);
  }
  async function share() {
    if (!shot.file) return;
    try {
      // Only the picture is handed over. With an address beside it the share sheet says "1 Link and 1 Image",
      // and some apps then post the link and drop the picture. The address is printed in the picture already.
      await navigator.share({ files: [shot.file] });
    } catch {
      // Closing the share sheet is a choice, not a failure. The picture is still here to copy or save.
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onClose={closed}
      onClick={pressedOutside}
      className="share-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(46rem,calc(100vw-2rem))] max-w-none overflow-y-auto overscroll-contain rounded-sheet border border-line bg-sheet text-ink shadow-float"
    >
      <div className="p-5 sm:p-6">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={heading} className="font-display text-[19px] leading-tight font-head tracking-title text-ink">
              Share as a picture
            </h2>
            <p className="mt-1 truncate text-[13px] leading-snug text-ink-2">{title}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="press flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-well text-ink-2 hover:text-ink">
            <svg viewBox="0 0 16 16" className="size-[15px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
            </svg>
          </button>
        </header>

        {/* The box has the shape of the picture and its paper colour, so the picture fills it without a jump. It is never taller than 58% of the window. */}
        <div className="relative mx-auto mt-4 overflow-hidden rounded-well border border-line bg-paper" style={{ aspectRatio: shot.ratio, width: `min(100%, calc(58dvh * ${shot.ratio}))` }}>
          {shot.url ? (
            // A picture made in this browser a moment ago: there is nothing for next/image to resize or cache.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot.url} alt={`The card “${title}” as a picture`} className="share-shot absolute inset-0 size-full object-contain" />
          ) : (
            <p className="absolute inset-0 grid place-items-center px-4 text-center text-[13px] text-ink-2">{shot.failed ? "The picture could not be made. Close this and try again." : "Making the picture"}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {shot.clip && (
            // As wide as its longest wording, so nothing beside it moves when the words change.
            <button ref={main} type="button" onClick={copy} aria-disabled={!ready} className={PRIMARY}>
              <span key={said === "copied" ? "copied" : "copy"} className="tick">
                {said === "copied" ? "Copied" : "Copy image"}
              </span>
            </button>
          )}
          <button ref={shot.clip ? undefined : main} type="button" onClick={() => shot.file && save(shot.file)} aria-disabled={!ready} className={shot.clip ? QUIET : PRIMARY}>
            Download
          </button>
          {shot.sheet && (
            <button type="button" onClick={share} className={QUIET}>
              Share
            </button>
          )}
          <p role="status" className={`text-[13px] text-ink-2 ${said === "failed" ? "basis-full sm:basis-auto" : "sr-only"}`}>
            {said === "copied" ? "Picture copied" : said === "failed" ? "It could not be copied here. Download it instead." : ""}
          </p>
        </div>
      </div>
    </dialog>
  );
}
