"use client";

import { useEffect } from "react";

/** A visual viewport this much shorter than the window means the on-screen keyboard is up. */
const KEYBOARD_MIN_PX = 120;

/**
 * Tells the page where the visible area is while a phone keyboard is open, so a screen can sit
 * exactly above the keys (iPhone Safari does not shrink the page for the keyboard).
 * Sets `kb-open` on <html> plus `--vv-top` and `--vv-h`; globals.css uses them for [data-keyboard-fit].
 */
export function useKeyboardViewport(onChange?: () => void) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      const open = window.innerHeight - vv.height > KEYBOARD_MIN_PX;
      root.classList.toggle("kb-open", open);
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.style.setProperty("--vv-h", `${vv.height}px`);
      onChange?.();
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      root.classList.remove("kb-open");
      root.style.removeProperty("--vv-top");
      root.style.removeProperty("--vv-h");
    };
  }, [onChange]);
}
