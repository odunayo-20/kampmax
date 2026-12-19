"use client";

import { useSignupCheck } from '@/lib/use-signup-check';
import { Suspense, useState, FormEvent, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, UserRound, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAuth } from "@/lib/auth-context";
import { useApp } from "@/lib/app-context";
import { nameProblem, normalizePhone } from "@/lib/identity-rules";
import { verifyEmailUrl } from "@/lib/return-to";
import {
  RegistrationCampusSelector,
  PasswordStrengthMeter,
  NigerianPhoneInput,
  CampusSafetyAgreement,
  ReferralCodeInput,
  validateReferralCode,
  VerifiedStudentBadgeNotice,
  TurnstileWidget,
  TURNSTILE_SITE_KEY,
  detectCampusFromEmail,
} from "@/components/auth";
import { cn } from "@/lib/utils";
import { Campus, UserRole } from "@/types";
import { KAMPMAX_ROLE_PATHS, type KampmaxRoleId } from "@/components/layout/footer/role-paths";

interface RoleChoice {
  id: KampmaxRoleId;
  /** Role actually issued by the backend auth contract. */
  role: UserRole;
  /** Where to send the member right after account creation. */
  next: string | null;
  cta: string;
}

const ROLE_CHOICES: RoleChoice[] = [
  { id: "customer", role: "student", next: null, cta: "Continue as Customer" },
  { id: "vendor", role: "vendor", next: "/onboarding/vendor", cta: "Become a Vendor" },
  { id: "freelancer", role: "student", next: "/onboarding/freelancer", cta: "Become a Freelancer" },
  { id: "service_provider", role: "student", next: "/onboarding/service-provider", cta: "Become a Service Provider" },
  { id: "employer", role: "student", next: "/onboarding/employer", cta: "Hire Talent" },
  { id: "agent", role: "student", next: "/onboarding/agent", cta: "Become an Accommodation Agent" },
];

function choiceById(id: KampmaxRoleId): RoleChoice {
  return ROLE_CHOICES.find((c) => c.id === id) ?? ROLE_CHOICES[0];
}

/** Mainstream mailbox providers plus Nigerian institutional (.edu.ng) emails. Mirrors the backend RegisterDto. */
const ALLOWED_EMAIL_DOMAIN =
  /@(?:(?:[a-z0-9-]+\.)*edu\.ng|gmail\.com|googlemail\.com|yahoo\.(?:com|co\.uk|co\.in|fr)|ymail\.com|outlook\.com|hotmail\.com|live\.com|msn\.com|icloud\.com|me\.com|proton\.me|protonmail\.com)$/i;

/** Which field a server rejection is about, from its wording; null when it is about the form as a whole. */
function fieldForServerMessage(message: string): "email" | "phone" | "password" | "firstName" | "lastName" | null {
  if (/first ?name/i.test(message)) return "firstName";
  if (/last ?name|surname/i.test(message)) return "lastName";
  if (/e-?mail/i.test(message)) return "email";
  if (/phone/i.test(message)) return "phone";
  if (/password/i.test(message)) return "password";
  return null;
}

/**
 * Validates the password against the backend's RegisterDto policy:
 * 8+ chars, at least one uppercase, one lowercase, one digit, one special char.
 */
function validateSignupPassword(password: string): string | null {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (Array.from(password).length > 128) return "Password must be at most 128 characters";
  if (/\s/.test(password)) return "Password cannot contain spaces or other whitespace";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter";
  if (!/\d/.test(password)) return "Password must include a number";
  if (!/[^A-Za-z\d\s]/.test(password)) return "Password must include a symbol such as !, @ or #";
  return null;
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, status: authStatus } = useAuth();
  const { campuses, selectedCampus, setSelectedCampus } = useApp();
  const campusParam = searchParams.get("campus");
  // A link such as /register?role=service_provider (from a role's landing page)
  // already knows what the visitor wants, so it skips the role picker.
  const roleParam = ROLE_CHOICES.find((c) => c.id === searchParams.get("role"))?.id;

  const [step, setStep] = useState<"role" | "form">(roleParam ? "form" : "role");
  const [choiceId, setChoiceId] = useState<KampmaxRoleId>(roleParam ?? "customer");
  const choice = choiceById(choiceId);

  const [manualCampus, setManualCampus] = useState<Campus | null>(null);
  const linkedCampus = campusParam ? campuses.find(
    (c) => c.id === campusParam || c.abbreviation.toLowerCase() === campusParam.toLowerCase()
  ) : null;

  function handleSelectCampus(campus: Campus) {
    setManualCampus(campus);
    setSelectedCampus(campus);
  }

  /** Where a role choice should land once we already have a session for
   * this person — the onboarding route for that capability (customer has
   * none, since they already are one), carrying the campus pick forward. */
  function destinationForExistingAccount(c: RoleChoice): string {
    if (!c.next) return "/home";
    const cid = chosenCampus?.id || campusParam;
    return cid ? `${c.next}?campus=${encodeURIComponent(cid)}` : c.next;
  }

  // Form fields — mapped 1-to-1 with backend RegisterDto
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // An invite link (?ref=KAMP-...) fills the code in.
  const [referralCode, setReferralCode] = useState(() => (searchParams.get("ref") ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20));
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  // Honeypot: real people never see this field, so it stays empty.
  const [website, setWebsite] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  // Institutional email detection: auto-picks campus and queues Verified Student badge
  const emailDetection = useMemo(() => {
    return detectCampusFromEmail(email, campuses);
  }, [email, campuses]);

  const campusAutoDetected = !manualCampus && !!emailDetection.matchedCampus;
  const chosenCampus = manualCampus ?? emailDetection.matchedCampus ?? linkedCampus ?? selectedCampus;
  useEffect(() => {
    if (campusAutoDetected && chosenCampus && chosenCampus.id !== selectedCampus?.id) {
      setSelectedCampus(chosenCampus);
    }
  }, [campusAutoDetected, chosenCampus, selectedCampus?.id, setSelectedCampus]);

  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  function validateForm() {
    const newErrors: Record<string, string> = {};

    // Mandatory campus selection
    if (!chosenCampus || !chosenCampus.id) {
      newErrors.campus = "Please select your campus or institution";
    }

    if (!firstName.trim()) newErrors.firstName = "First name is required";
    else newErrors.firstName = nameProblem(firstName) ?? "";
    if (!lastName.trim()) newErrors.lastName = "Last name is required";
    else newErrors.lastName = nameProblem(lastName) ?? "";

    if (!email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Enter a valid email address";
    } else if (!ALLOWED_EMAIL_DOMAIN.test(email.trim())) {
      newErrors.email = "Use a standard email (e.g. Gmail, Yahoo, Outlook) or your school email";
    }

    if (!phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^\+234[1-9]\d{9}$/.test(phone)) {
      newErrors.phone = "Enter a valid Nigerian number, e.g. 0803 123 4567";
    }

    if (referralCode && !validateReferralCode(referralCode).isValid) {
      newErrors.referralCode = "Correct the invite code or clear it to continue";
    }

    const passwordError = validateSignupPassword(password);
    if (passwordError) newErrors.password = passwordError;

    if (!confirmPassword) {
      newErrors.confirmPassword = "Confirm your password";
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    if (!agreedToTerms) {
      newErrors.terms = "You must agree to the Terms, Privacy Policy and Campus Safety Charter";
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      newErrors.captcha = "Complete the check to continue";
    }

    for (const key of Object.keys(newErrors)) if (!newErrors[key]) delete newErrors[key];
    return newErrors;
  }

  function touch(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setServerErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      delete next.general;
      return next;
    });
  }

  const problems = validateForm();
  const live = useSignupCheck({
    email: problems.email ? undefined : email.trim().toLowerCase(),
    phone: problems.phone ? undefined : phone,
    referralCode: problems.referralCode ? undefined : referralCode || undefined,
  });
  const errors: Record<string, string> = { ...serverErrors, ...live.errors };
  for (const [key, message] of Object.entries(problems)) {
    if (submitted || touched[key] || key === "referralCode") errors[key] = message;
  }

  function choose(id: KampmaxRoleId) {
    const c = choiceById(id);
    if (authStatus === "authenticated") {
      router.push(destinationForExistingAccount(c));
      return;
    }
    setChoiceId(id);
    setStep("form");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (loading || Object.values(live.errors).some(Boolean) || Object.keys(problems).length) return;
    if (!chosenCampus) return;

    setLoading(true);
    setServerErrors({});

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const result = await register({
        email: normalizedEmail,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
        phone: normalizePhone(phone.trim()),
        website,
        ...(captchaToken ? { captchaToken } : {}),
        ...(referralCode ? { referralCode: referralCode.trim().toUpperCase() } : {}),
      });

      if (result.success) {
        // Sync selected campus across the app
        setSelectedCampus(chosenCampus);

        // Queue the verified student badge in localStorage
        if (emailDetection.badgeQueued) {
          localStorage.setItem("kampmax_verified_student_queued", "true");
          localStorage.setItem("kampmax_institutional_email", normalizedEmail);
        }

        // Nobody is signed in yet: the emailed code does that. The campus to join,
        // the first-run feed customizer and the role's onboarding all wait for it.
        const extra = new URLSearchParams({ campus: chosenCampus.id });
        if (!choice.next) extra.set("welcome", "1");
        router.push(`${verifyEmailUrl(result.email ?? normalizedEmail, choice.next ?? undefined)}&${extra}`);
      } else {
        const field = fieldForServerMessage(result.message ?? "");
        setServerErrors(
          field ? { [field]: result.message ?? "" } : { general: result.message ?? "Registration failed." }
        );
        setCaptchaReset((n) => n + 1);
      }
    } catch {
      setServerErrors({ general: "Something went wrong. Please try again." });
      setCaptchaReset((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  // Avoid flashing before auth state is loaded
  if (authStatus === "loading") {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 border-2 border-kampmax-blue/20 border-t-kampmax-blue rounded-full animate-spin" />
      </div>
    );
  }

  // Step 1: Role/pathway selection
  if (step === "role") {
    const alreadySignedIn = authStatus === "authenticated";
    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1 text-sm text-kampmax-text-secondary hover:text-kampmax-text transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to intro
          </Link>
          <h1 className="text-2xl font-bold text-kampmax-text">
            {alreadySignedIn ? "You're already signed in" : "Create your Kampmax account"}
          </h1>
          <p className="text-sm text-kampmax-text-secondary mt-1">
            {alreadySignedIn
              ? "Pick what you'd like to activate on your existing account — no need to sign up again."
              : "Choose how you plan to use Kampmax. You can explore other opportunities after creating your account."}
          </p>
        </div>

        <div className="space-y-3">
          {ROLE_CHOICES.map((c) => {
            const path = KAMPMAX_ROLE_PATHS[c.id];
            const Icon = path.icon;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => choose(c.id)}
                className={cn(
                  "group w-full flex items-start gap-4 p-4 sm:p-5 rounded-xl border text-left transition-all",
                  "border-kampmax-border bg-white shadow-sm",
                  "hover:border-kampmax-blue/50 hover:shadow-md",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-kampmax-blue focus-visible:ring-offset-2"
                )}
              >
                <div className="w-12 h-12 rounded-xl bg-kampmax-blue/10 flex items-center justify-center flex-shrink-0 transition-colors group-hover:bg-kampmax-blue/15">
                  <Icon className="h-6 w-6 text-kampmax-blue" aria-hidden />
                </div>

                {/* Text runs down the card, one row at a time */}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h3 className="text-base font-semibold text-kampmax-text">
                    {path.title}
                  </h3>
                  <p className="text-sm leading-snug text-kampmax-text-secondary">
                    {path.description}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-kampmax-blue">
                    {c.cta}
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-kampmax-border bg-kampmax-muted/30 p-3.5">
          <p className="text-xs leading-relaxed text-kampmax-text-secondary">
            <span className="font-semibold text-kampmax-text">
              One account, many roles.
            </span>{" "}
            {alreadySignedIn
              ? "Whatever you pick is added to your current account — your existing profiles stay exactly as they are."
              : "Your Kampmax account is the starting point — after signing in you can also activate a freelancer, service provider or employer profile on the same account."}
          </p>
        </div>

        {!alreadySignedIn && (
          <p className="text-center text-sm text-kampmax-text-secondary">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-kampmax-blue hover:text-kampmax-blue-dark transition-colors"
            >
              Sign in
            </Link>
          </p>
        )}
      </div>
    );
  }

  // Step 2: Registration form with embedded campus, password meter, and phone formatter
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => setStep("role")}
            className="inline-flex items-center gap-1 text-sm text-kampmax-text-secondary hover:text-kampmax-text transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Change role
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-kampmax-blue/10 text-kampmax-blue">
            {KAMPMAX_ROLE_PATHS[choiceId].title}
          </span>
        </div>

        <h1 className="text-2xl font-bold text-kampmax-text">
          Create your account
        </h1>
        <p className="text-sm text-kampmax-text-secondary mt-1">
          {choice.next
            ? "We'll set up your campus account first, then begin your role onboarding."
            : "Fill in your details and select your school to start using Kampmax."}
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {errors.general && (
          <div className="p-3 bg-kampmax-error/10 border border-kampmax-error/20 rounded-lg">
            <p className="text-sm text-kampmax-error">{errors.general}</p>
          </div>
        )}

        {/* Embedded, Required Campus Selection */}
        <RegistrationCampusSelector
          selectedCampus={chosenCampus}
          onSelectCampus={handleSelectCampus}
          error={errors.campus}
          autoDetectedFromEmail={campusAutoDetected}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="First name"
            type="text"
            placeholder="John"
            value={firstName}
            onChange={(e) => { touch("firstName"); setFirstName(e.target.value); }}
            error={errors.firstName}
            leftIcon={<UserRound className="h-4 w-4" />}
            autoComplete="given-name"
          />
          <Input
            label="Last name"
            type="text"
            placeholder="Doe"
            value={lastName}
            onChange={(e) => { touch("lastName"); setLastName(e.target.value); }}
            error={errors.lastName}
            autoComplete="family-name"
          />
        </div>

        <Input
          label="Email address"
          type="email"
          placeholder="you@gmail.com"
          value={email}
          onChange={(e) => { touch("email"); setEmail(e.target.value); }}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          autoComplete="email"
        />

        {/* Verified Student Badge Notice upon institutional email detection */}
        {!errors.email && <VerifiedStudentBadgeNotice detection={emailDetection} />}

        {/* Nigerian Phone Number with Telco Detection */}
        <NigerianPhoneInput
          value={phone}
          onChange={(normalized) => { touch("phone"); setPhone(normalized); }}
          error={errors.phone}
        />

        {/* Password Input with Live Strength Meter */}
        <div className="space-y-1">
          <PasswordInput
            label="Password"
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => { touch("password"); setPassword(e.target.value); }}
            error={errors.password}
            autoComplete="new-password"
          />
          <PasswordStrengthMeter
            password={password}
            confirmPassword={errors.confirmPassword ? undefined : confirmPassword}
          />
        </div>

        <PasswordInput
          label="Confirm password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => { touch("confirmPassword"); setConfirmPassword(e.target.value); }}
          error={errors.confirmPassword}
          autoComplete="new-password"
        />

        {/* Optional Referral / Ambassador Code Accordion */}
        <ReferralCodeInput
          value={referralCode}
          onChange={(code) => { touch("referralCode"); setReferralCode(code); }}
          error={errors.referralCode}
        />

        {/* Terms of Service & Campus Safety Charter Agreement */}
        <CampusSafetyAgreement
          agreed={agreedToTerms}
          onChange={(val) => { touch("terms"); setAgreedToTerms(val); }}
          error={errors.terms}
        />

        {/* Honeypot: off-screen and skipped by keyboards and screen readers. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}
        />

        {live.message && <p role="status" className="text-xs text-kampmax-text-secondary">{live.message}</p>}
        <TurnstileWidget onToken={(token) => { setTouched((prev) => ({ ...prev, captcha: true })); setCaptchaToken(token); }} resetSignal={captchaReset} />
        {errors.captcha && <p className="text-sm text-kampmax-error">{errors.captcha}</p>}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Creating account...
            </span>
          ) : (
            "Create account"
          )}
        </Button>
      </form>

      <p className="text-center text-sm text-kampmax-text-secondary">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-kampmax-blue hover:text-kampmax-blue-dark transition-colors"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 border-2 border-kampmax-blue/20 border-t-kampmax-blue rounded-full animate-spin" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}