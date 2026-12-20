"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Store, ArrowRight } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { fetchCampuses, joinCampus } from "@/services/campus";
import { createVendorProfileApi, getVendorDashboardAccessApi } from "@/services/vendor-dashboard";
import { VENDOR_DASHBOARD_GATE } from "@/types/vendor-dashboard";
import type { Campus } from "@/types";

function VendorOnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const campusParam = searchParams.get("campus");
  const { status } = useAuth();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [campusesLoading, setCampusesLoading] = useState(true);
  const [checkingExisting, setCheckingExisting] = useState(true);

  const [storeName, setStoreName] = useState("");
  const [campusId, setCampusId] = useState(campusParam ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCampuses({ limit: 100 }).then((result) => {
      if (!cancelled) {
        setCampuses(result.data);
        setCampusesLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, []);

  // Someone can land here already having an active Vendor store — e.g. an
  // existing customer sent straight here from /register instead of
  // re-signing-up. Don't ask them to create a second one; take them
  // straight to the dashboard they already have.
  useEffect(() => {
    if (status !== "authenticated") {
      setCheckingExisting(false);
      return;
    }
    let cancelled = false;
    getVendorDashboardAccessApi()
      .then((access) => {
        if (cancelled) return;
        if (access.kind === VENDOR_DASHBOARD_GATE.APPROVED) {
          router.replace("/vendor");
          return;
        }
        setCheckingExisting(false);
      })
      .catch(() => { if (!cancelled) setCheckingExisting(false); });
    return () => { cancelled = true; };
  }, [status, router]);

  if (status === "loading" || (status === "authenticated" && checkingExisting)) {
    return (
      <div className="min-h-screen bg-kampmax-bg flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-sm w-full text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-100 mb-4">
            <Store className="h-8 w-8 text-primary-600" />
          </div>
          <h1 className="text-xl font-bold text-kampmax-text mb-2">Sign in to become a Vendor</h1>
          <p className="text-sm text-kampmax-text-secondary mb-6">
            Create a Kampmax account or sign in first — your vendor store is added to the same
            account, no second signup needed.
          </p>
          <div className="space-y-2">
            <Button className="w-full" onClick={() => router.push("/register?next=/onboarding/vendor")}>
              Create Account
            </Button>
            <Button variant="outline" className="w-full" onClick={() => router.push("/login?next=/onboarding/vendor")}>
              Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!storeName.trim()) {
      setError("Store name is required.");
      return;
    }
    if (!campusId) {
      setError("Please select the campus where you'll operate.");
      return;
    }

    setSubmitting(true);

    // POST /vendors requires campus membership. Join the chosen campus first;
    // a 409 just means the user is already a member.
    const { error: joinError } = await joinCampus(campusId);
    if (joinError && joinError.status !== 409) {
      setSubmitting(false);
      setError(joinError.message || "We couldn't add you to that campus. Please try again.");
      return;
    }

    const { error: apiError } = await createVendorProfileApi({
      storeName: storeName.trim(),
      campusId,
    });
    setSubmitting(false);

    if (apiError) {
      setError(apiError.message || "We couldn't create your vendor profile. Please try again.");
      return;
    }
    router.push("/vendor");
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 py-12 lg:py-16">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-100 mb-4">
            <Store className="h-8 w-8 text-primary-600" />
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-kampmax-text mb-3">
            Start selling on Kampmax
          </h1>
          <p className="text-kampmax-text-secondary max-w-lg mx-auto">
            Choose your store name and campus. Add products and finish your profile from your dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-kampmax-border p-6 lg:p-8">
          <h2 className="text-lg font-semibold text-kampmax-text">Store details</h2>
          <Input
            label="Store name"
            placeholder="e.g. Campus Gadgets Store"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            required
            maxLength={255}
          />

          <Select
            label="Campus"
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            required
            disabled={campusesLoading}
          >
            <option value="">{campusesLoading ? "Loading campuses..." : "Select your campus"}</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>

          {error && (
            <p className="text-sm text-error-600" role="alert">{error}</p>
          )}

          <div className="pt-2">
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Creating your store..." : (
                <span className="inline-flex items-center gap-1.5">
                  Create my store <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </Button>
            <p className="mt-3 text-center text-xs text-kampmax-text-secondary">
              Add your phone and business address later under Verification.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function VendorOnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-kampmax-bg flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      }
    >
      <VendorOnboardingForm />
    </Suspense>
  );
}
