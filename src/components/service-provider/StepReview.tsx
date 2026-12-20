"use client";

import { Input, Select } from "@/components/ui";
import { useCampusOptions } from "@/hooks/use-campus-options";
import { campusIdOrUndefined } from "@/lib/campus-id";
import type { ServiceProviderOnboardingDraft } from "@/types/service-provider";

export function isApplicationComplete(draft: ServiceProviderOnboardingDraft | null): boolean {
  const name = draft?.profile?.displayName?.trim() ?? "";
  return name.length >= 2 && name.length <= 150 && !!campusIdOrUndefined(draft?.location?.primaryCampusId);
}

export function ProviderBasics({ draft, onUpdate }: {
  draft: ServiceProviderOnboardingDraft;
  onUpdate: (value: Partial<ServiceProviderOnboardingDraft>) => void;
}) {
  const { campuses, isLoading } = useCampusOptions();
  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold">Your provider profile</h2>
      <label className="block space-y-2">
        <span>Name customers will see</span>
        <Input required minLength={2} maxLength={150} placeholder="Ada's Cleaning"
          value={draft.profile.displayName ?? ""}
          onChange={(e) => onUpdate({ profile: { ...draft.profile, displayName: e.target.value } })} />
      </label>
      <label className="block space-y-2">
        <span>Primary campus</span>
        <Select required value={draft.location.primaryCampusId ?? ""}
          onChange={(e) => onUpdate({ location: { ...draft.location, primaryCampusId: e.target.value } })}>
          <option value="">{isLoading ? "Loading campuses..." : "Choose your campus"}</option>
          {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
        </Select>
      </label>
      <p className="text-sm text-kampmax-text-secondary">Add services, pricing, photos and hours from your dashboard after signup.</p>
    </div>
  );
}

interface StepReviewProps {
  draft: ServiceProviderOnboardingDraft | null;
  onEditStep: (step: number) => void;
  useSavedHours?: boolean;
  onHoursChange?: (value: boolean) => void;
  termsAccepted: boolean;
  onTermsChange: (accepted: boolean) => void;
}

/**
 * The last step. It only reviews and collects the agreement; submitting is done by
 * the layout's footer button, which the page enables once the application is
 * complete and the terms are accepted — so there is one submit button, and one place
 * that decides when it works.
 */
export function StepReview({ draft, onEditStep, termsAccepted, onTermsChange, useSavedHours, onHoursChange }: StepReviewProps) {
  const { campuses } = useCampusOptions();
  const hours = draft?.availability?.days?.filter((day) => day.isAvailable && day.openTime && day.closeTime) ?? [];
  const campus = campuses.find((item) => item.id === draft?.location.primaryCampusId);
  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-kampmax-border bg-white p-6 space-y-3">
        <h2 className="text-xl font-semibold">Check your details</h2>
        <p>{draft?.profile.displayName?.trim() || "Add a display name"}</p>
        <p>{campus?.name ?? "Check your campus selection"}</p>
        {!!draft?.services?.length && <p>Saved services include {draft.services.map((service) => service.name).join(", ")}.</p>}
        {onHoursChange && hours.length > 0 && (
          <label className="flex gap-3 text-sm">
            <input type="checkbox" checked={!!useSavedHours} onChange={(event) => onHoursChange(event.target.checked)} />
            <span>Use saved hours for {hours.map((day) => [day.label, day.openTime, "to", day.closeTime].join(" ")).join(", ")}</span>
          </label>
        )}
        <button type="button" className="font-semibold text-primary-600" onClick={() => onEditStep(1)}>Edit details</button>
        <p className="text-sm text-kampmax-text-secondary">Kampmax will review your profile. Customers can find your published services after approval.</p>
      </section>

      {/* Terms & Agreement */}
      <div className="rounded-xl border border-kampmax-border bg-white p-6 space-y-4">
        <h3 className="text-lg font-semibold text-kampmax-text">Terms & Agreement</h3>
        <label className="flex items-start gap-3 rounded-lg border border-neutral-200 p-3 hover:bg-neutral-50 cursor-pointer">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => onTermsChange(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-600"
          />
          <span className="text-sm text-kampmax-text">
            I have read and agree to the Kampmax Service Provider Terms of Service and marketplace
            policies, including the payment and payout policies and the cancellation and refund
            policies for service bookings.
          </span>
        </label>
        {!termsAccepted && (
          <p className="text-sm text-kampmax-text-secondary">
            Tick the box to enable <span className="font-medium">Submit Application</span>.
          </p>
        )}
      </div>
    </div>
  );
}