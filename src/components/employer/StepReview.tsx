"use client";

import { EMPLOYER_CLIENT_TYPES } from "@/config/employer";
import type { EmployerOnboardingDraft } from "@/types/employer";

export function StepReview({ draft, onEditStep }: {
  draft: EmployerOnboardingDraft;
  onEditStep: (step: number) => void;
}) {
  const type = EMPLOYER_CLIENT_TYPES.find((option) => option.value === draft.clientType);
  return (
    <section className="space-y-5 rounded-xl border border-kampmax-border bg-white p-6">
      <h2 className="text-xl font-semibold text-kampmax-text">Review your hiring profile</h2>
      <dl className="space-y-4">
        <div>
          <dt className="text-sm text-kampmax-text-secondary">Hiring as</dt>
          <dd>{type?.label ?? "Choose a hiring type"}</dd>
        </div>
        <div>
          <dt className="text-sm text-kampmax-text-secondary">Name freelancers will see</dt>
          <dd className="break-words">{draft.profile.displayName?.trim() || "Add a display name"}</dd>
        </div>
      </dl>
      <button type="button" className="font-semibold text-primary-600" onClick={() => onEditStep(1)}>Edit details</button>
      <p className="text-sm text-kampmax-text-secondary">You can post a job as soon as you create your profile.</p>
    </section>
  );
}
