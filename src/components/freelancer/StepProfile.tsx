"use client";

import { Input } from "@/components/ui";
import type { FreelancerOnboardingDraft } from "@/types/freelancer";

interface Props {
  draft: FreelancerOnboardingDraft | null;
  onUpdate: (data: Partial<FreelancerOnboardingDraft>) => void;
}

export function StepProfile({ draft, onUpdate }: Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Introduce yourself</h2>
      {/* Professional headline */}
      <div>
        <label htmlFor="headline" className="block text-sm font-medium text-kampmax-text mb-1.5">
          Professional title <span className="text-red-500">*</span>
        </label>
        <Input
          id="headline"
          value={draft?.profile.headline ?? ""}
          onChange={(e) => onUpdate({ profile: { ...draft?.profile, headline: e.target.value } })}
          placeholder="e.g., Full-Stack Developer | React & Node.js"
          maxLength={100}
          required
        />
        <p className="mt-1 text-xs text-kampmax-text-secondary">
          A short title describing what you do. Shown on your card. Use 2 to 100 characters.
        </p>
      </div>

      {/* Bio */}
      <div>
        <label htmlFor="bio" className="block text-sm font-medium text-kampmax-text mb-1.5">
          Bio <span className="text-red-500">*</span>
        </label>
        <textarea
          id="bio"
          value={draft?.profile.bio ?? ""}
          onChange={(e) => onUpdate({ profile: { ...draft?.profile, bio: e.target.value } })}
          placeholder="Tell clients about your experience, what makes you unique, and the kind of work you love doing..."
          rows={4}
          className="w-full h-28 px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 resize-y"
          maxLength={500}
        />
        <p className="mt-1 text-xs text-kampmax-text-secondary">
          Your professional background and what makes you stand out. Use 20 to 500 characters.
        </p>
      </div>

    </div>
  );
}
