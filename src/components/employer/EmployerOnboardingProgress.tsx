"use client";

import { ChevronRight, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { canJumpToStep } from "@/lib/onboarding-steps";
import {
  EMPLOYER_ONBOARDING_STEP_LABELS,
  EMPLOYER_ONBOARDING_STEP_DESCRIPTIONS,
  type EmployerOnboardingStepId,
  type EmployerOnboardingStatus,
} from "@/types/employer";

interface EmployerOnboardingProgressProps {
  currentStep: EmployerOnboardingStepId;
  status?: EmployerOnboardingStatus | null;
  completedSteps?: EmployerOnboardingStepId[];
  className?: string;
  /** When given, finished and earlier steps become buttons that jump back to them. */
  onStepClick?: (step: EmployerOnboardingStepId) => void;
}

const STEP_GROUPS: { label: string; steps: EmployerOnboardingStepId[] }[] = [
  { label: "Your Profile", steps: [1, 2] },
  { label: "Contact", steps: [3] },
  { label: "Hiring", steps: [4] },
  { label: "Review", steps: [5] },
];

const BLOCKING_STATUSES: EmployerOnboardingStatus[] = ["PENDING_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"];

export function EmployerOnboardingProgress({
  currentStep,
  status,
  completedSteps = [],
  className,
  onStepClick,
}: EmployerOnboardingProgressProps) {
  const isBlocking = status && BLOCKING_STATUSES.includes(status as EmployerOnboardingStatus);

  if (isBlocking) {
    return (
      <div className={cn("rounded-xl bg-neutral-50 p-6 border border-neutral-200", className)}>
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-100">
            <Loader2 className="h-5 w-5 text-primary-600 animate-spin" />
          </div>
          <div>
            <h3 className="font-semibold text-kampmax-text">
              {status === "PENDING_REVIEW" && "Profile Under Review"}
              {status === "APPROVED" && "Profile Approved"}
              {status === "REJECTED" && "Profile Rejected"}
              {status === "SUSPENDED" && "Profile Suspended"}
            </h3>
            <p className="text-sm text-kampmax-text-secondary">
              {status === "PENDING_REVIEW" &&
                "Kampmax is reviewing your employer profile. You'll be notified once a decision is made."}
              {status === "APPROVED" && "Congratulations! You're ready to hire freelancers."}
              {status === "REJECTED" && "Your profile was not approved. Check your email for details."}
              {status === "SUSPENDED" && "Your employer profile has been suspended."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <nav className={cn("space-y-4", className)} aria-label="Onboarding progress">
      {STEP_GROUPS.map((group) => (
        <div key={group.label} className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
            {group.label}
          </p>
          <div className="space-y-1.5">
            {group.steps.map((step) => {
              const isCompleted = completedSteps.includes(step);
              const isCurrent = step === currentStep;
              const isFuture = !isCompleted && !isCurrent;

              const jumpable = !!onStepClick && canJumpToStep(step, currentStep, completedSteps);
              const Row = jumpable ? "button" : "div";

              return (
                <Row
                  key={step}
                  {...(jumpable ? { type: "button" as const, onClick: () => onStepClick?.(step) } : {})}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-200 text-left",
                    jumpable && "cursor-pointer hover:shadow-sm hover:border-primary-300",
                    isCurrent
                      ? "bg-primary-50 border border-primary-200 ring-1 ring-primary-500"
                      : isCompleted
                      ? "bg-success-50 border border-success-200"
                      : "bg-neutral-50 border border-neutral-200 text-neutral-400",
                    isFuture && "opacity-50"
                  )}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      isCompleted
                        ? "bg-success-600 text-white"
                        : isCurrent
                        ? "bg-primary-600 text-white"
                        : "bg-neutral-200 text-neutral-400"
                    )}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : <span>{step}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-sm font-medium truncate", isFuture && "text-neutral-400")}>
                      {EMPLOYER_ONBOARDING_STEP_LABELS[step]}
                    </p>
                    <p className={cn("text-[11px] truncate", isFuture && "text-neutral-400")}>
                      {EMPLOYER_ONBOARDING_STEP_DESCRIPTIONS[step]}
                    </p>
                  </div>
                  {isCurrent && <ChevronRight className="h-5 w-5 text-primary-600 flex-shrink-0" />}
                  {isCompleted && !isCurrent && <Check className="h-5 w-5 text-success-600 flex-shrink-0" />}
                </Row>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

// Compact step indicator for top of page
export function EmployerStepIndicator({
  currentStep,
  completedSteps = [],
  onStepClick,
}: {
  currentStep: EmployerOnboardingStepId;
  completedSteps?: EmployerOnboardingStepId[];
  onStepClick?: (step: EmployerOnboardingStepId) => void;
}) {
  const allSteps: EmployerOnboardingStepId[] = [1, 2, 3, 4, 5];

  return (
    <div
      className="hidden md:flex items-center gap-1 overflow-x-auto pb-2 px-2 -mx-2"
      role="navigation"
      aria-label="Onboarding steps"
    >
      {allSteps.map((step, index) => {
        const isCompleted = completedSteps.includes(step);
        const isCurrent = step === currentStep;

        const jumpable = !!onStepClick && canJumpToStep(step, currentStep, completedSteps);
        const Dot = jumpable ? "button" : "div";

        return (
          <div key={step} className="flex items-center flex-shrink-0">
            <Dot
              {...(jumpable
                ? { type: "button" as const, onClick: () => onStepClick?.(step), "aria-label": `Go to step ${step}` }
                : {})}
              className={cn(
                jumpable && "cursor-pointer hover:ring-2 hover:ring-primary-300",
                "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                isCompleted
                  ? "bg-success-600 text-white"
                  : isCurrent
                  ? "bg-primary-600 text-white"
                  : "bg-neutral-200 text-neutral-400"
              )}
              aria-current={isCurrent ? "step" : undefined}
            >
              {isCompleted ? <Check className="h-4 w-4" /> : <span>{step}</span>}
            </Dot>
            {index < allSteps.length - 1 && (
              <div
                className={cn(
                  "flex-1 h-1.5 mx-1 rounded transition-colors max-w-[80px]",
                  isCompleted || isCurrent ? "bg-primary-600" : "bg-neutral-200"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
