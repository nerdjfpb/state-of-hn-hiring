/**
 * Makes a picture of a card, for sharing.
 *
 * The card is drawn as it stands on the page (its numbers, its chart, light or
 * dark), set on the paper colour, with a foot of two lines under it. On the
 * left: the name of the site and the address of the page. On the right: who
 * built the site, and where to find them. The picture is made in the visitor's
 * browser, so sharing costs the site nothing and no server is asked.
 *
 * It is made in three steps, and each is kept short:
 *   1. copy    the card is copied into an SVG picture, with its styles and its font inside (modern-screenshot)
 *   2. draw    that picture, the paper and the foot are drawn on one canvas
 *   3. encode  the canvas becomes a PNG file
 *
 * This file and the package it uses are loaded only when someone reaches for
 * a share button.
 */
import { domToForeignObjectSvg } from "modern-screenshot";
import { AUTHOR } from "../site/pages";
import { EDGE, FOOT } from "./share-size";

/** The strokes of the logo, on its 28 by 28 grid (the same path as in logo.tsx). */
const TALLY_STROKES = "M8.5 8v12M12.2 8v12M15.9 8v12M19.6 8v12M5.5 18.5l17-9";
/** The credit, at the right end of the foot of every picture: who built the site, and their own site under it. */
const BUILT_BY = `${AUTHOR.lead} ${AUTHOR.name}`;
const BUILT_AT = AUTHOR.site;

/**
 * Safari and Firefox can draw an SVG picture a moment before the font inside
 * it is ready, and the text then comes out in the wrong face. They draw the
 * card again, twice, a moment apart.
 *
 * The package has its own cure for this, and it is why this file draws the
 * card itself: the package waits 100 ms for every element that has a CSS
 * background, and every hatched bar has one. A card with 12 hatched bars
 * waited 1.3 seconds, one with 21 waited 2.3 seconds, for nothing: a hatch is
 * a pattern, not a file to load.
 */
const DRAWS_EARLY = typeof navigator !== "undefined" && (/Firefox/.test(navigator.userAgent) || (/AppleWebKit/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent)));
const REDRAWS = 2;
const REDRAW_MS = 80;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Step 1: the card as a picture a canvas can draw. */
async function copyOf(card: HTMLElement): Promise<{ image: HTMLImageElement; width: number; height: number }> {
  // A chart that is still drawing itself (the first second after it comes on screen) is jumped to its end.
  // The copy takes every mark as it stands at this moment, so it would catch the chart half drawn.
  for (const motion of card.getAnimations({ subtree: true })) {
    try {
      motion.finish();
    } catch {
      // A motion that never ends cannot be jumped to its end. It is copied as it stands.
    }
  }
  const svg = await domToForeignObjectSvg(card, {
    // The share button itself is not part of the picture.
    filter: (node) => !(node instanceof Element && node.hasAttribute("data-share-skip")),
    // The picture shows the finished chart. A copied mark would start its drawing
    // again and be caught at the first frame (hidden), so no copy animates.
    onCloneEachNode: (copy) => {
      if (copy instanceof HTMLElement || copy instanceof SVGElement) copy.style.animation = "none";
    },
  });
  // XML allows no control characters: one of them in a name would stop the picture from loading.
  const xml = new XMLSerializer().serializeToString(svg).replace(/[\u0000-\u0008\v\f\u000E-\u001F\uD800-\uDFFF￾￿]/gu, "");
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const picture = new Image();
    picture.decoding = "sync";
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error("The picture could not be made."));
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });
  return { image, width: Number(svg.getAttribute("width")), height: Number(svg.getAttribute("height")) };
}

/**
 * Step 3: a canvas as a PNG file.
 *
 * `canvas.toBlob` is the usual way, but Chrome does that work only when the
 * page has nothing else to do, and it waits up to a second for such a moment.
 * With the preview opening, the wait was 0.7 to 0.9 seconds for 0.1 seconds of
 * work. (`OffscreenCanvas.convertToBlob` waits the same way.) `toDataURL` has
 * no queue: it does the work now and hands back the file as text, which is
 * turned into bytes here.
 */
function png(canvas: HTMLCanvasElement): Blob {
  const url = canvas.toDataURL("image/png");
  const text = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(text.length);
  for (let at = 0; at < text.length; at++) bytes[at] = text.charCodeAt(at);
  return new Blob([bytes], { type: "image/png" });
}

export async function cardImage(card: HTMLElement): Promise<Blob> {
  const frame = card.closest<HTMLElement>(".tally") ?? document.body;
  const look = getComputedStyle(frame);
  const token = (name: string) => look.getPropertyValue(name).trim();
  // A card on a phone is narrow, so it is drawn at a higher scale: the picture is never under about 1,300 pixels wide.
  const scale = Math.min(4, Math.max(2, 1300 / (card.offsetWidth + 2 * EDGE)));
  const px = (value: number) => Math.round(value * scale);

  const copy = await copyOf(card);
  const cardWidth = Math.floor(copy.width * scale);
  const cardHeight = Math.floor(copy.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = cardWidth + 2 * px(EDGE);
  canvas.height = cardHeight + px(EDGE) + px(FOOT);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser cannot draw the picture.");

  const paper = token("--paper");
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(copy.image, px(EDGE), px(EDGE), cardWidth, cardHeight);
  if (DRAWS_EARLY) {
    for (let turn = 0; turn < REDRAWS; turn++) {
      await wait(REDRAW_MS);
      pen.fillStyle = paper;
      pen.fillRect(px(EDGE), px(EDGE), cardWidth, cardHeight);
      pen.drawImage(copy.image, px(EDGE), px(EDGE), cardWidth, cardHeight);
    }
  }

  // The foot under the card, two lines high.
  const middle = px(EDGE) + cardHeight + px(FOOT) / 2;
  const upper = middle - px(10);
  const lower = middle + px(10);
  const left = px(EDGE);
  const right = canvas.width - px(EDGE);
  const face = look.fontFamily;
  pen.textBaseline = "middle";

  // On the right: who built it, and their site under that.
  pen.textAlign = "right";
  pen.fillStyle = token("--ink");
  pen.font = `500 ${px(13)}px ${face}`;
  pen.fillText(BUILT_BY, right, upper);
  let credit = pen.measureText(BUILT_BY).width;
  pen.fillStyle = token("--ink-2");
  pen.font = `400 ${px(13)}px ${face}`;
  pen.fillText(BUILT_AT, right, lower);
  credit = Math.max(credit, pen.measureText(BUILT_AT).width);

  // On the left: the logo, then the name of the site with the address of the page under it.
  const logo = px(30);
  pen.save();
  pen.translate(left, middle - logo / 2);
  pen.scale(logo / 28, logo / 28);
  pen.fillStyle = token("--accent");
  pen.beginPath();
  pen.roundRect(0, 0, 28, 28, 8);
  pen.fill();
  pen.strokeStyle = "#ffffff";
  pen.lineWidth = 1.9;
  pen.lineCap = "round";
  pen.stroke(new Path2D(TALLY_STROKES));
  pen.restore();

  pen.textAlign = "left";
  const textLeft = left + logo + px(10);
  pen.fillStyle = token("--ink");
  pen.font = `600 ${px(16)}px ${face}`;
  pen.fillText("Who is hiring?", textLeft, upper);

  pen.fillStyle = token("--ink-2");
  pen.font = `400 ${px(13)}px ${face}`;
  const room = right - credit - px(16) - textLeft;
  // The whole address if it fits beside the credit, or only the site.
  const address = [`${location.host}${location.pathname === "/" ? "" : location.pathname}`, location.host].find((text) => pen.measureText(text).width <= room);
  if (address) pen.fillText(address, textLeft, lower);

  return png(canvas);
}
