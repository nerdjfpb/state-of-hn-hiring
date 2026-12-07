"use client";

/**
 * A select drawn by the site, used wherever a reader picks one of a list.
 *
 * Why not the browser's <select>: its open list is drawn by the operating
 * system (grey, the system's font, as tall as the screen), so it is the one
 * thing on a page that does not look like the page. This one is a pill that
 * opens the same floating list as the filter menus in the bar above the charts.
 *
 * What the browser's select does for free, this one does itself:
 *
 *   keys      Enter, Space or an arrow opens the list. Arrows, Home, End,
 *             Page Up and Page Down move the mark. Enter or Space picks.
 *             Escape closes and keeps the choice. Tab closes and moves on.
 *   typing    a letter or two jumps to the option that starts with them.
 *   readers   a screen reader hears the name, "combobox", the choice, and each
 *             option as the mark reaches it.
 *   pointer   a click outside closes the list; the pointer moves the mark.
 *   room      the list opens upward when there is no room under the button,
 *             and lines up with the right edge when it would leave the window.
 *
 * The pattern is the "select-only combobox" of the ARIA Authoring Practices:
 * the focus never leaves the button, and aria-activedescendant names the
 * option that has the mark. What each key does is in select-keys.ts.
 *
 * Motion: opened with the pointer, the list grows out of the button (tally.css,
 * .select-list). Opened from the keyboard it is there at once, because a key
 * press should never wait for a picture. It always closes at once.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { matchTyped, moveMark } from "./select-keys";

export interface SelectOption<Value extends string = string> {
  value: Value;
  label: string;
}

interface SelectProps<Value extends string> {
  /** What is being picked, for a screen reader: "Technology". It is not drawn. */
  label: string;
  value: Value;
  options: readonly SelectOption<Value>[];
  onChange: (value: Value) => void;
  /** More classes for the button. */
  className?: string;
}

/** The letters typed so far are forgotten after this long without a key. */
const TYPING_PAUSE = 500;
/** The room the list wants under the button, and to its right, in pixels. With less, it opens the other way. */
const ROOM_BELOW = 260;
const ROOM_RIGHT = 250;

const BUTTON = "press inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border bg-well py-1.5 pr-3 pl-3.5 text-left text-[13px] leading-normal font-medium text-ink transition-colors duration-150 hover:border-ink";
const LIST = "select-list absolute z-30 max-h-80 w-max max-w-[min(18rem,calc(100vw-2rem))] min-w-[max(100%,11rem)] overflow-auto overscroll-contain rounded-well border border-line bg-sheet p-1.5 shadow-float";
const OPTION = "flex cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2 text-[13px] whitespace-nowrap text-ink data-[mark]:bg-well";

export function Select<Value extends string>({ label, value, options, onChange, className = "" }: SelectProps<Value>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: "", timer: undefined as ReturnType<typeof setTimeout> | undefined });
  /** Null while the list is closed. Open: which way it opened, and whether a key opened it. */
  const [open, setOpen] = useState<{ up: boolean; right: boolean; byKey: boolean } | null>(null);
  const [mark, setMark] = useState(0);

  const chosen = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const optionId = (index: number) => `${id}-option-${index}`;
  const listId = `${id}-list`;

  function show(byKey: boolean, at = chosen) {
    const box = button.current?.getBoundingClientRect();
    // Up only when there is more room above than below; to the right edge only when the left one would push the list out of the window.
    const up = box ? window.innerHeight - box.bottom < ROOM_BELOW && box.top > window.innerHeight - box.bottom : false;
    const right = box ? window.innerWidth - box.left < ROOM_RIGHT && box.right > window.innerWidth - box.left : false;
    setMark(at);
    setOpen({ up, right, byKey });
  }
  function pick(index: number) {
    const option = options[index];
    setOpen(null);
    if (option && option.value !== value) onChange(option.value);
  }

  // A click outside closes the list. A press on the button or on an option is handled where it happens.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Keep the option with the mark in sight, in a list longer than its box.
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${mark}`)?.scrollIntoView({ block: "nearest" });
  }, [open, mark, id]);

  useEffect(() => {
    const memory = typed.current;
    return () => clearTimeout(memory.timer);
  }, []);

  /** A letter was typed: add it to the letters so far and move the mark to the option they lead to. */
  function type(letter: string) {
    const memory = typed.current;
    clearTimeout(memory.timer);
    memory.text += letter;
    memory.timer = setTimeout(() => (memory.text = ""), TYPING_PAUSE);
    const found = matchTyped(
      options.map((option) => option.label),
      memory.text,
      open ? mark : chosen,
    );
    if (found === null) return;
    if (open) setMark(found);
    else show(true, found);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    // A space is a letter while a name is being typed ("React Native"); otherwise it opens the list or picks.
    const letter = key.length === 1 && (key !== " " || typed.current.text !== "");
    if (letter) {
      event.preventDefault();
      event.stopPropagation();
      return type(key);
    }
    if (!open) {
      if (key === "Enter" || key === " " || key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
        event.preventDefault();
        event.stopPropagation();
        show(true, key === "Home" ? 0 : key === "End" ? options.length - 1 : chosen);
      }
      return;
    }
    if (key === "Tab") return setOpen(null);
    const moved = moveMark(key, mark, options.length);
    if (moved === null && key !== "Enter" && key !== " " && key !== "Escape") return;
    // The list is open and the key is one of its own: nothing around the select (a chart that listens for Escape, the page that scrolls on Space) should act on it too.
    event.preventDefault();
    event.stopPropagation();
    if (moved !== null) setMark(moved);
    else if (key === "Escape") setOpen(null);
    else pick(mark);
  }

  return (
    <div ref={root} className="relative inline-block max-w-full">
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open !== null}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(mark) : undefined}
        onClick={() => (open ? setOpen(null) : show(false))}
        onKeyDown={onKeyDown}
        // Tab, or a click on another control, takes the focus away: the list goes with it. A press on an option takes the focus nowhere (relatedTarget is null), so it is not caught here.
        onBlur={(event) => {
          if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(null);
        }}
        className={`${BUTTON} ${open ? "border-ink" : "border-line"} ${className}`}
      >
        <span className="truncate">{options[chosen]?.label}</span>
        <svg viewBox="0 0 12 12" className={`size-3 shrink-0 text-ink-2 transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          data-instant={open.byKey ? "" : undefined}
          className={`${LIST} ${open.up ? "bottom-full mb-2" : "top-full mt-2"} ${open.right ? "right-0" : "left-0"} ${open.up ? (open.right ? "origin-bottom-right" : "origin-bottom-left") : open.right ? "origin-top-right" : "origin-top-left"}`}
          // A press on the list must not take the focus from the button: the keys go on working after a click on the scroll bar.
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={index === chosen}
              data-mark={index === mark ? "" : undefined}
              className={`${OPTION} ${index === chosen ? "font-medium" : ""}`}
              onClick={() => {
                pick(index);
                button.current?.focus();
              }}
              // Only a pointer that really moved takes the mark: when the keys scroll the list under a still pointer, the mark stays with the keys.
              onPointerMove={(event) => {
                if ((event.movementX !== 0 || event.movementY !== 0) && index !== mark) setMark(index);
              }}
            >
              {option.label}
              {index === chosen && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
