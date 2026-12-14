"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";

interface Pin {
  latitude: number;
  longitude: number;
}

/**
 * Pins an address to where the person is now, so the delivery fee can be worked out from the distance.
 * The browser asks for permission; each way it can fail is said in words.
 */
export function PinAddressButton({
  pin,
  onPin,
}: {
  pin: Partial<Pin> | null | undefined;
  onPin: (pin: Pin) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pinned = typeof pin?.latitude === "number" && typeof pin?.longitude === "number";

  function locate() {
    setProblem(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setProblem("This browser can't share your location.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        onPin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      (err) => {
        setBusy(false);
        setProblem(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked for this site. Allow it in your browser settings to pin this address."
            : "Couldn't read your location. Try again."
        );
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        className="inline-flex items-center gap-2 h-9 px-3 text-sm font-medium rounded-md border border-kampmax-border bg-white text-kampmax-text hover:bg-kampmax-muted/60 disabled:opacity-60"
      >
        <LocateFixed className="h-4 w-4 text-kampmax-blue" />
        {busy ? "Finding you…" : pinned ? "Pinned. Update pin to here" : "Pin this address at my location"}
      </button>
      {problem && (
        <p role="alert" className="mt-1 text-xs text-kampmax-error">
          {problem}
        </p>
      )}
    </div>
  );
}
