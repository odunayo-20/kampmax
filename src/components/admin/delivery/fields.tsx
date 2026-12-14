"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const INPUT = "h-10 w-full rounded-md border border-kampmax-border bg-white px-2.5 text-sm text-kampmax-text disabled:bg-kampmax-muted/50";
export const BUTTON_PRIMARY =
  "inline-flex h-9 items-center justify-center rounded-md bg-kampmax-blue px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50";
export const BUTTON_PLAIN =
  "inline-flex h-9 items-center justify-center rounded-md border border-kampmax-border bg-white px-4 text-sm font-medium text-kampmax-text hover:bg-kampmax-muted/60 disabled:opacity-50";

export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-kampmax-text">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-kampmax-text-secondary">{hint}</p>}
      {error && <p className="mt-1 text-xs text-kampmax-error">{error}</p>}
    </div>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  disabled,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
  inputMode?: "decimal" | "numeric" | "text";
}) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input id={id} className={INPUT} value={value} disabled={disabled} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function Toggle({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label htmlFor={id} className={cn("flex items-start gap-3 rounded-md border border-kampmax-border p-3", disabled && "opacity-60")}>
      <input id={id} type="checkbox" className="mt-0.5 h-4 w-4" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-medium text-kampmax-text">{label}</span>
        {hint && <span className="block text-xs text-kampmax-text-secondary">{hint}</span>}
      </span>
    </label>
  );
}

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-kampmax-border bg-white p-4 sm:p-5">
      <h2 className="text-base font-semibold text-kampmax-text">{title}</h2>
      {hint && <p className="mt-0.5 mb-3 text-sm text-kampmax-text-secondary">{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 border-b border-kampmax-border">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
            t.value === value ? "border-kampmax-blue text-kampmax-blue" : "border-transparent text-kampmax-text-secondary hover:text-kampmax-text"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Problem({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 text-sm text-kampmax-error">
      {message}
    </p>
  );
}

export const messageOf = (e: unknown): string => (e instanceof Error ? e.message : "Something went wrong. Try again.");
