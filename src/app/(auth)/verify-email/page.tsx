"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui";
import { OtpInput, OTP_LENGTH, useResendTimer, PostRegistrationWelcomeModal } from "@/components/auth";
import { useAuth } from "@/lib/auth-context";
import { joinCampus } from "@/services/campus";
import { safeReturnTo } from "@/lib/return-to";

/**
 * The step between "account created" and "signed in": the code emailed at sign-up.
 * Query: email (required), returnTo (where to go after), campus (campus id to join),
 * welcome=1 (show the feed customizer first, for new customers).
 */
function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = (params.get("email") ?? "").trim().toLowerCase();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const campusId = params.get("campus");
  const showWelcome = params.get("welcome") === "1";

  const { verifyEmail, resendVerification } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [welcomeName, setWelcomeName] = useState<string | null>(null);
  const resend = useResendTimer();

  async function handleSubmit(value = code) {
    if (value.length !== OTP_LENGTH) {
      setError("Please enter the complete 6-digit code.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await verifyEmail(email, value);
      if (!result.success) {
        setError(result.message ?? "Verification failed.");
        setCode("");
        return;
      }
      if (campusId) {
        try {
          await joinCampus(campusId);
        } catch {
          // The chosen campus is still saved on this device; joining can be retried later.
        }
      }
      if (showWelcome) setWelcomeName(result.user?.name.split(" ")[0] ?? "");
      else router.push(returnTo);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResending(true);
    setError("");
    try {
      const result = await resendVerification(email);
      if (result.success) {
        setNotice("If that address has an account waiting, a new code is on its way.");
        resend.restart();
        setCode("");
      } else {
        setError(result.message ?? "Could not send a new code.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setResending(false);
    }
  }

  if (!email) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-2xl font-bold text-kampmax-text">Verify your email</h1>
        <p className="text-sm text-kampmax-text-secondary">
          We need the email address you signed up with.
        </p>
        <Link href="/register" className="text-sm font-medium text-kampmax-blue hover:text-kampmax-blue-dark">
          Create an account
        </Link>
        <p className="text-sm text-kampmax-text-secondary">
          Already signed up?{" "}
          <Link href="/login" className="font-medium text-kampmax-blue hover:text-kampmax-blue-dark">
            Sign in
          </Link>{" "}
          and we will send a code.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/register"
          className="inline-flex items-center gap-1 text-sm text-kampmax-text-secondary hover:text-kampmax-text transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Use a different email
        </Link>
        <h1 className="text-2xl font-bold text-kampmax-text">Verify your email</h1>
        <p className="text-sm text-kampmax-text-secondary mt-1">
          We sent a 6-digit code to <span className="font-medium text-kampmax-text">{email}</span>. Enter it to
          finish creating your account.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-kampmax-error/10 border border-kampmax-error/20 rounded-lg">
          <p className="text-sm text-kampmax-error">{error}</p>
        </div>
      )}
      {notice && !error && <p className="text-sm text-kampmax-text-secondary text-center">{notice}</p>}

      <OtpInput
        value={code}
        onChange={(v) => {
          setCode(v);
          setError("");
        }}
        onComplete={handleSubmit}
        disabled={loading}
        hasError={!!error}
      />

      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={() => handleSubmit()}
        disabled={loading || code.length !== OTP_LENGTH}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Verifying...
          </span>
        ) : (
          "Verify and continue"
        )}
      </Button>

      <div className="text-center">
        {resend.left > 0 ? (
          <p className="text-sm text-kampmax-text-secondary">
            Resend code in <span className="font-medium text-kampmax-text">{resend.left}s</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="text-sm font-medium text-kampmax-blue hover:text-kampmax-blue-dark transition-colors"
          >
            {resending ? "Sending..." : "Resend code"}
          </button>
        )}
      </div>

      <PostRegistrationWelcomeModal
        isOpen={welcomeName !== null}
        firstName={welcomeName ?? ""}
        onComplete={() => router.push(returnTo)}
      />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 border-2 border-kampmax-blue/20 border-t-kampmax-blue rounded-full animate-spin" />
        </div>
      }
    >
      <VerifyEmailForm />
    </Suspense>
  );
}
