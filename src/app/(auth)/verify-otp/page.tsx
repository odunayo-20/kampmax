"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui";
import { OtpInput, OTP_LENGTH, useResendTimer } from "@/components/auth/OtpInput";
import { useAuth } from "@/lib/auth-context";

function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";

  const { verifyOtp, resendOtp } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const resend = useResendTimer();
  const [resending, setResending] = useState(false);

  async function handleSubmit(otpCode = code) {
    if (otpCode.length !== OTP_LENGTH) {
      setError("Please enter the complete 6-digit code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await verifyOtp(email, otpCode);
      if (result.success) {
        setSuccess(true);
        setTimeout(() => {
          router.push(`/reset-password?token=${result.token}`);
        }, 1500);
      } else {
        setError(result.message ?? "Verification failed.");
        setCode("");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResending(true);
    try {
      await resendOtp(email);
      resend.restart();
      setCode("");
    } catch {
      // silent
    } finally {
      setResending(false);
    }
  }

  if (success) {
    return (
      <div className="space-y-6 text-center">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-kampmax-success/10 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-kampmax-success" />
          </div>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-kampmax-text">
            Code verified!
          </h1>
          <p className="text-sm text-kampmax-text-secondary mt-2">
            Redirecting to reset password...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/forgot-password"
          className="inline-flex items-center gap-1 text-sm text-kampmax-text-secondary hover:text-kampmax-text transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-kampmax-text">
          Enter verification code
        </h1>
        <p className="text-sm text-kampmax-text-secondary mt-1">
          We sent a 6-digit code to{" "}
          <span className="font-medium text-kampmax-text">{email}</span>
        </p>
      </div>

      {error && (
        <div className="p-3 bg-kampmax-error/10 border border-kampmax-error/20 rounded-lg">
          <p className="text-sm text-kampmax-error">{error}</p>
        </div>
      )}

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
          "Verify code"
        )}
      </Button>

      <div className="text-center">
        {resend.left > 0 ? (
          <p className="text-sm text-kampmax-text-secondary">
            Resend code in{" "}
            <span className="font-medium text-kampmax-text">{resend.left}s</span>
          </p>
        ) : (
          <button
            onClick={handleResend}
            disabled={resending}
            className="text-sm font-medium text-kampmax-blue hover:text-kampmax-blue-dark transition-colors"
          >
            {resending ? "Sending..." : "Resend code"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 border-2 border-kampmax-blue/20 border-t-kampmax-blue rounded-full animate-spin" />
        </div>
      }
    >
      <VerifyOtpForm />
    </Suspense>
  );
}
