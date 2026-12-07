"use client";

/**
 * The search box of the skill gap page: type, and the technologies that fit
 * are listed under it, each with the roles it would win.
 *
 * It holds no numbers of its own: the page passes them in.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { suggest } from "@/lib/dashboard/skills";
import { count, more } from "./skill-format";

interface SearchProps {
  /** Every technology the box knows, the most named first. */
  names: string[];
  /** How many there are in all, known before the list has loaded. */
  nameCount: number;
  stack: string[];
  /** The roles each technology would win. Empty when there are too few roles to say. */
  wins: ReadonlyMap<string, number>;
  /** The roles could not be loaded. */
  failed: boolean;
  onAdd: (skill: string) => void;
  /** Other words for the empty box. A screen reader is always told "Search 1,708 technologies". */
  placeholder?: string;
}

/**
 * The arrow keys move through the list, Enter adds the marked one, Escape
 * closes the list. The list opens with no animation: it follows typing, and
 * motion on every key would feel slow.
 *
 * On a phone no technology could be added (found on an iPhone, 2026-12-08):
 * a tap on an option took the cursor out of the box, the list closed, and the
 * tap landed on nothing. So the list no longer closes because the cursor
 * left. It closes on a press outside, on Tab to another control, on Escape,
 * and after an add. The keyboard of a phone covers the lower options: closing
 * the keyboard leaves the list open, with every option in reach.
 */
export function TechSearch({ names, nameCount, stack, wins, failed, onAdd, placeholder }: SearchProps) {
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [note, setNote] = useState("");
  /** What a screen reader is told after an add. A sighted visitor sees the new chip, so it is not printed: a line of text here would push the pills down. */
  const [said, setSaid] = useState("");
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const options = suggest(names, typed, new Set(stack));
  const shown = open && options.length > 0;
  const marked = Math.min(active, options.length - 1);

  // A press outside the box and its list closes the list.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function add(skill: string) {
    onAdd(skill);
    setTyped("");
    setOpen(false);
    setNote("");
    setSaid(`${skill} added.`);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (options.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive((marked + (event.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const text = typed.trim();
      if (!text) return;
      const exact = names.find((name) => name.toLowerCase() === text.toLowerCase());
      if (shown) add(options[marked]);
      else if (exact && stack.includes(exact)) setNote(`${exact} is already in the stack.`);
      else if (options.length > 0) add(options[0]);
      else setNote(`No role names “${text}”.`);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div>
      <div ref={root} className="relative">
        <svg viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-ink-2" aria-hidden>
          <path d="M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM11 11l3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {/* 16px on a phone: a smaller text box makes iOS zoom the page when it is touched. */}
        <input
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown ? `${listId}-${marked}` : undefined}
          aria-label={`Search ${count(nameCount)} technologies`}
          placeholder={placeholder ?? `Search ${count(nameCount)} technologies`}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setOpen(true);
            setActive(0);
            setNote("");
          }}
          onFocus={() => setOpen(true)}
          // Tab, or a press on another control, takes the cursor there: the list goes with it. A press on an option or on the page takes it nowhere (relatedTarget is null), so it is not caught here.
          onBlur={(event) => {
            if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          // A phone must not "correct" the name of a technology into a word it knows.
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          className="w-full rounded-full border border-line bg-well py-2 pr-3.5 pl-9 text-base text-ink placeholder:text-[13px] placeholder:text-ink-2 hover:border-ink sm:text-[13px]"
        />
        {/* A press on the list must not take the cursor out of the box, so the keyboard of a phone stays up for the next name. */}
        <ul id={listId} role="listbox" aria-label="Technologies" hidden={!shown} onMouseDown={(event) => event.preventDefault()} className="absolute top-full left-0 z-30 mt-2 max-h-80 w-full overflow-auto rounded-well border border-line bg-sheet p-1.5 shadow-float">
          {options.map((name, position) => (
            <li
              key={name}
              id={`${listId}-${position}`}
              role="option"
              aria-selected={position === marked}
              onClick={() => add(name)}
              onPointerMove={() => setActive(position)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-[13px] text-ink ${position === marked ? "bg-well" : ""}`}
            >
              <span className="truncate">{name}</span>
              {wins.size > 0 && <span className="num text-xs whitespace-nowrap text-ink-2">{more(wins.get(name))} {wins.get(name) === 1 ? "role" : "roles"}</span>}
            </li>
          ))}
        </ul>
      </div>
      <p role="status" className={`text-[13px] text-ink-2 ${failed || note ? "mt-2" : ""}`}>
        {failed ? "The roles did not load, so only the example can be shown. Reload the page to try again." : note}
        <span className="sr-only">{said}</span>
      </p>
    </div>
  );
}
