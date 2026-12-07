/**
 * One bar cut into the parts of a whole, with a row under it for each part.
 * The parts are told apart by their place and their shade, and every row
 * prints its number, so nothing rests on colour alone.
 *
 * `list={false}` draws the bar alone, for a card whose rows under the bar
 * already name the parts in the same order.
 */
import { formatValue } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { stagger } from "./motion";

export interface Part {
  label: string;
  /** The share of the whole, in percent. */
  value: number | null;
  /** The class that fills the part's piece of the bar and its dot. */
  fill: string;
  /** One more line for the hover readout. */
  detail: string;
}

export function SplitBar({ parts, unit, list = true }: { parts: Part[]; unit: string; list?: boolean }) {
  const percent = (value: number | null) => formatValue(value, "percent");
  const readout = (part: Part) => tip({ title: part.label, rows: [{ label: unit, value: percent(part.value) }], note: part.detail });
  return (
    <div>
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-mark">
        {parts.map((part, position) => (part.value ? <span key={part.label} className={`draw-right block min-w-0.5 ${part.fill}`} style={{ flex: `${part.value} 1 0%`, ...stagger(position, parts.length) }} data-tip={readout(part)} /> : null))}
      </div>
      {list && (
        <ul className="mt-3 flex flex-col">
          {parts.map((part) => (
            <li key={part.label} className="-mx-2 flex items-center gap-2.5 rounded-xl px-2 py-1.5 data-[active]:bg-well" data-tip={readout(part)}>
              <span aria-hidden className={`size-2.5 shrink-0 rounded-[3px] ${part.fill}`} />
              <span className="text-[13px] leading-tight text-ink">{part.label}</span>
              <span className="num ml-auto text-[13px] font-medium text-ink">{percent(part.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
