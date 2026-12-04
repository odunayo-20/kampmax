"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export const OTP_LENGTH = 6;

/** Seconds left before a code may be sent again; `restart()` begins the wait. */
export function useResendTimer(seconds = 30) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return { left, restart: () => setLeft(seconds) };
}

interface OtpInputProps {
  /** The digits typed so far (0 to 6 characters). */
  value: string;
  onChange: (value: string) => void;
  /** Called once all six digits are in, by typing or pasting. */
  onComplete: (code: string) => void;
  disabled?: boolean;
  hasError?: boolean;
}

/** Six digit boxes: typing moves on, backspace moves back, a pasted code fills them all. */
export function OtpInput({ value, onChange, onComplete, disabled, hasError }: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus the first box on arrival and whenever the parent clears the code.
  useEffect(() => {
    if (value === "" && !disabled) refs.current[0]?.focus();
  }, [value, disabled]);

  function commit(next: string, focusIndex: number) {
    onChange(next);
    refs.current[Math.min(focusIndex, OTP_LENGTH - 1)]?.focus();
    if (next.length === OTP_LENGTH) onComplete(next);
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (raw !== "" && !digits) return;
    const next = value.slice(0, index) + digits.slice(-1) + value.slice(index + 1);
    // Box left empty in the middle: keep the gap by trimming, as a code is typed left to right.
    commit(next.slice(0, OTP_LENGTH), digits ? index + 1 : index);
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (pasted) commit(pasted, pasted.length);
  }

  return (
    <div className="flex justify-center gap-2 sm:gap-3">
      {Array.from({ length: OTP_LENGTH }, (_, i) => {
        const digit = value[i] ?? "";
        return (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Digit ${i + 1} of ${OTP_LENGTH}`}
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digit && i > 0) refs.current[i - 1]?.focus();
            }}
            onPaste={handlePaste}
            disabled={disabled}
            className={cn(
              "w-11 h-14 sm:w-12 text-center text-xl font-bold rounded-lg border transition-colors",
              "focus:outline-none focus:ring-1",
              digit
                ? "border-kampmax-blue bg-kampmax-blue/10 text-kampmax-text"
                : "border-kampmax-border bg-white text-kampmax-text",
              hasError && "border-kampmax-error"
            )}
          />
        );
      })}
    </div>
  );
}
