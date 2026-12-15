import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const CHIP = "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors";
const ON = "border-kampmax-blue bg-kampmax-blue text-white";
const OFF = "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50";

/** Pick one. The app's OptionChips and Chips do the same. */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)} className={cn(CHIP, o.id === value ? ON : OFF)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Pick any number, such as facilities. The app's MultiChips does the same. */
export function MultiChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; label: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button key={o.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(o.id)} className={cn(CHIP, on ? ON : OFF)}>
            {on && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
