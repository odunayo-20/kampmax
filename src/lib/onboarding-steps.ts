/**
 * Onboarding wizards let people jump back to a step they've finished or passed,
 * never ahead to one they haven't reached (that would skip required fields).
 */
export function canJumpToStep(step: number, currentStep: number, completedSteps: readonly number[]): boolean {
  return step !== currentStep && (step < currentStep || completedSteps.includes(step));
}
