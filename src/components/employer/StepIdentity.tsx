"use client";

import { Building2, User } from "lucide-react";
import { Input } from "@/components/ui";
import { cn } from "@/lib/utils";
import { EMPLOYER_CLIENT_TYPES } from "@/config/employer";
import type { EmployerOnboardingDraft } from "@/types/employer";

interface StepIdentityProps {
  draft: EmployerOnboardingDraft | null;
  onUpdate: (data: Partial<EmployerOnboardingDraft>) => void;
}

export function StepIdentity({ draft, onUpdate }: StepIdentityProps) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-kampmax-text">Who Are You Hiring As?</h2>
        <p className="mt-1 text-sm text-kampmax-text-secondary">
          Choose the option that best describes you.
        </p>
      </div>

      {/* Client type selection */}
      <div role="radiogroup" aria-label="Client type" className="space-y-3">
        {EMPLOYER_CLIENT_TYPES.map((option) => {
          const selected = draft?.clientType === option.value;
          const Icon = option.value === "individual" ? User : Building2;
          return (
            <label
              key={option.value}
              className={cn(
                "flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all",
                selected
                  ? "border-primary-600 ring-1 ring-primary-600 bg-primary-50"
                  : "border-kampmax-border hover:border-primary-200"
              )}
            >
              <input
                type="radio"
                name="clientType"
                value={option.value}
                checked={selected}
                onChange={() => onUpdate({ clientType: option.value })}
                className="mt-1 h-4 w-4 accent-primary-600"
              />
              <span className="flex-1">
                <span className="flex items-center gap-2 font-medium text-kampmax-text">
                  <Icon className="h-4 w-4 text-primary-600" aria-hidden />
                  {option.label}
                </span>
                <span className="block text-sm text-kampmax-text-secondary mt-0.5">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {draft?.clientType && (
        <div className="border-t border-kampmax-border pt-6 space-y-6">
          <div>
            <h3 className="font-semibold text-kampmax-text">Display name</h3>
            <p className="text-sm text-kampmax-text-secondary mt-0.5">
              This is what freelancers will see.
            </p>
          </div>

          <div>
            <label htmlFor="displayName" className="block text-sm font-medium text-kampmax-text mb-1.5">
              Display Name <span className="text-kampmax-error">*</span>
            </label>
            <Input
              id="displayName"
              value={draft?.profile.displayName ?? ""}
              onChange={(e) => onUpdate({ profile: { ...draft?.profile, displayName: e.target.value } })}
              placeholder="Your name or business name"
              minLength={2} maxLength={150}
              required
            />
            <p className="mt-1 text-xs text-kampmax-text-secondary">Use 2 to 150 characters.</p>
          </div>
        </div>
      )}
    </div>
  );
}
