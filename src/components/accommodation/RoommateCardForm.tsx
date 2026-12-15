"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useMyRoommateCard, useRoommateActions } from "@/hooks/use-roommates";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth-context";
import { describeHousingError } from "@/lib/accommodation-text";
import {
  aboutProblem,
  blankForm,
  cardBody,
  formFromCard,
  GENDER_OPTIONS,
  MOVE_IN_OPTIONS,
  ROOMMATE_ABOUT_MAX,
  SHARE_RENT_OPTIONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
  TIDINESS_OPTIONS,
  VISITOR_OPTIONS,
  type RoommateForm,
} from "@/lib/roommates";
import { ChipGroup } from "./FilterChips";
import { LoadError, Section, useAsk } from "./enquiry-parts";

/** Make or change my roommate card, pause it, or close it. The app has the same screen. */
export function RoommateCardForm() {
  const { status } = useAuth();
  const router = useRouter();
  const { selectedCampus } = useApp();
  const listing = useSearchParams().get("listing") ?? undefined;
  const mine = useMyRoommateCard();
  const actions = useRoommateActions();
  const [edits, setEdits] = useState<Partial<RoommateForm>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const busy = actions.save.isPending || actions.setStatus.isPending;
  const { confirm, dialog } = useAsk(busy);

  if (status !== "authenticated") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <p className="text-sm text-kampmax-text-secondary">
          <Link href={`/login?returnTo=${encodeURIComponent("/accommodation/roommates/card")}`} className="font-semibold text-kampmax-blue underline">Sign in</Link> to make your roommate card.
        </p>
      </main>
    );
  }
  if (mine.isPending) return <main className="mx-auto max-w-2xl px-4 py-8"><div className="h-64 animate-pulse rounded-xl bg-kampmax-muted" /></main>;
  if (mine.isError) return <main className="mx-auto max-w-2xl px-4 py-8"><LoadError what="load your card" error={mine.error} onRetry={() => void mine.refetch()} /></main>;

  const card = mine.data ?? null;
  const form: RoommateForm = { ...(card ? formFromCard(card) : blankForm(selectedCampus.id, listing)), ...edits };
  const set = <K extends keyof RoommateForm>(key: K) => (value: RoommateForm[K]) => {
    setEdits((e) => ({ ...e, [key]: value }));
    setProblem(null);
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = !form.campusId ? "Choose your campus first." : aboutProblem(form.about);
    setProblem(found);
    if (found) return;
    try {
      await actions.save.mutateAsync(cardBody(form));
      router.replace("/accommodation/roommates");
    } catch (reason) {
      setProblem(describeHousingError(reason));
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link href="/accommodation/roommates" className="text-sm text-kampmax-blue hover:underline">← Find a roommate</Link>
      <h1 className="mt-3 text-3xl font-bold text-kampmax-text">My roommate card</h1>
      <p className="mt-2 text-sm text-kampmax-text-secondary">Only a short name and what you choose here is shown. Everything is optional except how you live.</p>

      <form className="mt-5 space-y-4" onSubmit={(e) => void save(e)}>
        <Section title="How you live">
          <ChipGroup label="Sleep" options={SLEEP_OPTIONS} value={form.sleep} onChange={set("sleep")} />
          <ChipGroup label="Tidiness" options={TIDINESS_OPTIONS} value={form.tidiness} onChange={set("tidiness")} />
          <ChipGroup label="Visitors" options={VISITOR_OPTIONS} value={form.visitors} onChange={set("visitors")} />
          <ChipGroup label="Smoking" options={SMOKING_OPTIONS} value={form.smoking} onChange={set("smoking")} />
        </Section>
        <Section title="Your share of the rent" hint="The most you can pay for a year.">
          <ChipGroup label="Share of the rent" options={SHARE_RENT_OPTIONS} value={form.maxRent} onChange={set("maxRent")} />
        </Section>
        <Section title="When do you need to move in?">
          <ChipGroup label="Move in" options={MOVE_IN_OPTIONS} value={form.moveIn} onChange={set("moveIn")} />
        </Section>
        <Section title="Who would you share with?" hint="Same gender only needs your gender on your profile.">
          <ChipGroup label="Who to match with" options={GENDER_OPTIONS} value={form.genderPreference} onChange={set("genderPreference")} />
        </Section>
        <label className="block text-sm text-kampmax-text-secondary">
          About you (optional)
          <textarea
            value={form.about}
            onChange={(e) => set("about")(e.target.value)}
            maxLength={ROOMMATE_ABOUT_MAX}
            rows={4}
            placeholder="300 level, quiet, I study at night."
            className="mt-1 block w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm text-kampmax-text"
          />
          <span className="text-xs">{form.about.length}/{ROOMMATE_ABOUT_MAX}</span>
        </label>
        {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
        <button type="submit" disabled={busy} className="rounded-lg bg-kampmax-blue px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {actions.save.isPending ? "Saving..." : card ? "Save my card" : "Make my card"}
        </button>
      </form>

      {card && (
        <div className="mt-6 flex flex-wrap gap-3 border-t border-kampmax-border pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => actions.setStatus.mutate(card.status === "OPEN" ? "PAUSED" : "OPEN")}
            className="rounded-lg border border-kampmax-border px-4 py-2 text-sm disabled:opacity-60"
          >
            {card.status === "OPEN" ? "Pause my card" : "Show my card again"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirm({
                title: "Close your card?",
                body: "People can no longer see it and any waiting requests are declined. You can make a card again later.",
                confirmLabel: "Close it",
                run: async () => {
                  await actions.setStatus.mutateAsync("CLOSED");
                  router.replace("/accommodation/roommates");
                },
              })
            }
            className="rounded-lg px-4 py-2 text-sm text-red-700 underline disabled:opacity-60"
          >
            Close my card
          </button>
        </div>
      )}
      {dialog}
    </main>
  );
}
