"use client";

import { useState, type ReactNode } from "react";

const INPUT =
  "w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

/** "series_d_plus" reads better as "series d plus". */
export function readable(value: string): string {
  return value.replaceAll("_", " ");
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-xs font-medium text-zinc-600">{label}</div>
      {children}
      {hint ? <div className="mt-1 text-[11px] leading-snug text-zinc-400">{hint}</div> : null}
    </div>
  );
}

/** A text box. Leaving it empty stores null, which is how "not stated" is saved. */
export function TextInput({
  label,
  hint,
  value,
  onChange,
  placeholder = "not stated",
  transform,
}: {
  label: string;
  hint?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  transform?: (value: string) => string;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        aria-label={label}
        className={INPUT}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => {
          const next = transform ? transform(event.target.value) : event.target.value;
          onChange(next === "" ? null : next);
        }}
      />
    </Field>
  );
}

export function NumberInput({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        aria-label={label}
        className={INPUT}
        type="number"
        min={0}
        value={value ?? ""}
        placeholder="not stated"
        onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))}
      />
    </Field>
  );
}

export function Select<Value extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: Value;
  options: readonly Value[];
  onChange: (value: Value) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <select aria-label={label} className={INPUT} value={value} onChange={(event) => onChange(event.target.value as Value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {readable(option)}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800">
      <input
        type="checkbox"
        className="size-4 accent-blue-600"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

/** Pick any number of values from a fixed list. Kept in the list's own order. */
export function Chips<Value extends string>({
  label,
  hint,
  options,
  values,
  onChange,
}: {
  label: string;
  hint?: string;
  options: readonly Value[];
  values: Value[];
  onChange: (values: Value[]) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((option) => {
          const selected = values.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                const next = selected ? values.filter((value) => value !== option) : [...values, option];
                onChange(options.filter((candidate) => next.includes(candidate)));
              }}
              className={`rounded-full border px-2.5 py-1 text-xs ${
                selected
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400"
              }`}
            >
              {readable(option)}
            </button>
          );
        })}
      </div>
    </Field>
  );
}

/** A free list of short texts: type one and press Enter or a comma to add it. */
export function Tags({
  label,
  hint,
  values,
  onChange,
  placeholder = "type and press Enter",
  transform,
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  transform?: (value: string) => string;
}) {
  const [pending, setPending] = useState("");

  function add() {
    const items = pending
      .split(",")
      .map((item) => (transform ? transform(item.trim()) : item.trim()))
      .filter((item) => item !== "" && !values.includes(item));
    if (items.length > 0) onChange([...values, ...items]);
    setPending("");
  }

  return (
    <Field label={label} hint={hint}>
      <div className="flex min-h-[34px] flex-wrap items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-1.5 py-1 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
        {values.map((value) => (
          <span key={value} className="flex items-center gap-1 rounded bg-zinc-100 py-0.5 pl-2 pr-1 text-xs text-zinc-800">
            {value}
            <button
              type="button"
              aria-label={`Remove ${value}`}
              className="rounded px-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
              onClick={() => onChange(values.filter((item) => item !== value))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          aria-label={label}
          className="min-w-[120px] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-zinc-400"
          value={pending}
          placeholder={values.length === 0 ? placeholder : ""}
          onChange={(event) => setPending(event.target.value)}
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add();
            } else if (event.key === "Backspace" && pending === "" && values.length > 0) {
              onChange(values.slice(0, -1));
            }
          }}
        />
      </div>
    </Field>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="flex items-center justify-between border-b border-zinc-100 px-4 py-2.5">
        <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
        {aside}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}
