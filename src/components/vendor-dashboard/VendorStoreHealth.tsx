"use client";

import { NextStepCard } from "@/components/ui/NextStepCard";
import { useVendorStoreHealth } from "@/hooks/use-vendor-dashboard";
import { nextSetupStep } from "@/services/vendor-dashboard-api";

/** One setup step to do next, not a score. Hidden while loading and once the store is set up. */
export function VendorStoreHealth() {
  const { data: health } = useVendorStoreHealth();
  const step = nextSetupStep(health);
  return <NextStepCard step={step} href={step?.href ?? "/vendor/store"} kicker="Finish setting up" />;
}
