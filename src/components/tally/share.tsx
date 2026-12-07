"use client";

/**
 * The share button of a card. A press opens a preview (share-preview.tsx) of
 * the picture that will be shared: the card as it stands on the page, with
 * the name of the site and who built it under it. From the preview the picture
 * is copied, saved, or handed to the share sheet.
 *
 * The code that makes the picture is fetched when the pointer or the keyboard
 * first reaches a share button, so a page that nobody shares never loads it
 * and a press does not have to wait for it.
 */
import { useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { SharePreview, type Shot } from "./share-preview";
import { EDGE, FOOT } from "./share-size";

/** "Pay by role" as a file name: pay-by-role.png */
const fileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "chart"}.png`;

/** Waits until the browser has drawn the next frame. A tab that draws no frames (it is hidden) is not waited for longer than 80 ms. */
const painted = () =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 80);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(timer);
        resolve();
      }),
    );
  });

export function ShareButton({ title }: { title: string }) {
  const [shot, setShot] = useState<Shot | null>(null);
  /** Counts the previews opened. A picture that arrives after its preview was closed is thrown away. */
  const turn = useRef(0);

  async function open(event: MouseEvent<HTMLButtonElement>) {
    const card = event.currentTarget.closest<HTMLElement>("[data-card]");
    if (!card || shot) return;
    const mine = ++turn.current;
    setShot({
      host: card.closest<HTMLElement>(".tally") ?? document.body,
      // The picture is the card, with paper around it and a foot under it.
      ratio: (card.offsetWidth + 2 * EDGE) / (card.offsetHeight + EDGE + FOOT),
      file: null,
      url: null,
      failed: false,
      clip: typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function",
      sheet: false,
    });
    try {
      // The preview is drawn on screen first. Making the picture keeps the page busy for a moment, and a press must be answered before that.
      const [{ cardImage }] = await Promise.all([import("./share-image"), painted()]);
      const file = new File([await cardImage(card)], fileName(title), { type: "image/png" });
      if (turn.current !== mine) return;
      const url = URL.createObjectURL(file);
      const sheet = navigator.canShare?.({ files: [file] }) ?? false;
      setShot((now) => now && { ...now, file, url, sheet });
    } catch {
      if (turn.current === mine) setShot((now) => now && { ...now, failed: true });
    }
  }

  function closed() {
    turn.current++;
    if (shot?.url) URL.revokeObjectURL(shot.url);
    setShot(null);
  }

  /** The pointer or the keyboard is on the button: the code that makes the picture is fetched now, so a press does not wait for it. */
  function warm() {
    void import("./share-image");
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        onPointerEnter={warm}
        onPointerDown={warm}
        onFocus={warm}
        data-share-skip
        aria-haspopup="dialog"
        aria-label={`Share “${title}” as a picture`}
        title="Share as a picture"
        className="press flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-well text-ink-2 hover:text-ink"
      >
        <svg viewBox="0 0 16 16" className="size-[15px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8 10V2.2M5 5l3-3 3 3M3 8.5v4a1.3 1.3 0 0 0 1.3 1.3h7.4A1.3 1.3 0 0 0 13 12.5v-4" />
        </svg>
      </button>
      {/* The preview is put in the frame of the site, outside the card, so it is not in the picture and a black card does not turn it black. */}
      {shot && createPortal(<SharePreview title={title} shot={shot} onClosed={closed} />, shot.host)}
    </>
  );
}
