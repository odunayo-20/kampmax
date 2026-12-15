"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { shouldAskBirthday } from "@/lib/occasions";
import { fetchMyProfile } from "@/services/profile";

const STORAGE_KEY = "kampmax_birthday_prompt";

function readDismissals(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/**
 * Asks signed-in people who have not given a birthday to add one, so Kampmax can wish them a happy birthday.
 * "Not now" hides it for a month on this browser. Shows nothing for anyone else.
 */
export function BirthdayPrompt() {
  const { status, user } = useAuth();
  const signedIn = status === "authenticated" && !!user;
  // undefined until the browser's saved choice is read, so it never flashes up and away.
  const [dismissedAt, setDismissedAt] = useState<number | null | undefined>(undefined);
  const profile = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const { data, error } = await fetchMyProfile();
      if (!data) throw new Error(error?.message || "Could not load your profile.");
      return data;
    },
    enabled: signedIn,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (user) setDismissedAt(readDismissals()[user.id] ?? null);
  }, [user]);

  if (!signedIn || !profile.data || dismissedAt === undefined) return null;
  if (!shouldAskBirthday(profile.data, dismissedAt ?? undefined)) return null;

  function notNow() {
    if (!user) return;
    const now = Date.now();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readDismissals(), [user.id]: now }));
    } catch {
      // Private mode: it just comes back next visit.
    }
    setDismissedAt(now);
  }

  return (
    <section
      aria-label="Add your birthday"
      className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4"
    >
      <div>
        <h2 className="text-sm font-bold text-neutral-900">Add your birthday</h2>
        <p className="mt-0.5 text-xs text-neutral-600">
          We will wish you a happy birthday on the day. Only you and Kampmax see it.
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Link href="/profile/edit" className="text-xs font-bold text-primary-700 hover:underline">
          Add
        </Link>
        <button type="button" onClick={notNow} className="text-xs font-semibold text-neutral-500 hover:text-neutral-800">
          Not now
        </button>
      </div>
    </section>
  );
}
