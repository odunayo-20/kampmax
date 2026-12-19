"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, ChevronRight, ChevronLeft } from "lucide-react";
import { Button, Logo } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

const TOUR_SLIDES = [
  {
    id: "marketplace",
    title: "Shop on campus",
    description: "Buy textbooks, tech and more from students nearby, or list your own items for sale.",
  },
  {
    id: "services",
    title: "Get paid for your skills",
    description: "Offer tutoring, design or photography services, or hire a student on your campus.",
  },
  {
    id: "community",
    title: "Find your people",
    description: "Join campus discussions, find a roommate or get help tracking down a lost item.",
  },
  {
    id: "events",
    title: "Get in on the action",
    description: "Explore campus events, get digital tickets and find student discounts.",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { setHasCompletedOnboarding } = useApp();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slide = TOUR_SLIDES[currentSlide];
  const isLast = currentSlide === TOUR_SLIDES.length - 1;
  const isFirst = currentSlide === 0;

  function handleCreateAccount() {
    setHasCompletedOnboarding(true);
    router.push("/register");
  }

  function handleSignIn() {
    setHasCompletedOnboarding(true);
    router.push("/login");
  }

  function handleExploreGuest() {
    setHasCompletedOnboarding(true);
    router.push("/home");
  }

  function handleNext() {
    if (isLast) {
      handleCreateAccount();
    } else {
      setCurrentSlide((s) => s + 1);
    }
  }

  function handlePrev() {
    if (!isFirst) {
      setCurrentSlide((s) => s - 1);
    }
  }

  // Keyboard navigation
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        if (!isLast) setCurrentSlide((s) => s + 1);
      } else if (e.key === "ArrowLeft") {
        if (!isFirst) setCurrentSlide((s) => s - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFirst, isLast]);


  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-neutral-50 via-white to-neutral-50 text-kampmax-text">
      {/* Top Header */}
      <header className="px-6 pt-6 pb-2 flex items-center justify-between max-w-xl mx-auto w-full">
        <Logo size="sm" />

        <button
          onClick={handleExploreGuest}
          className="text-xs font-semibold text-kampmax-text-secondary hover:text-kampmax-blue transition-colors py-1.5 px-3 rounded-full hover:bg-neutral-100"
        >
          Explore as Guest
        </button>
      </header>

      {/* Main Tour Showcase */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-6 max-w-xl mx-auto w-full">
        <Image
          src={`/onboarding/${slide.id}.svg`}
          alt=""
          width={400}
          height={290}
          unoptimized
          className="w-full max-w-[400px] h-auto"
        />
        <div aria-live="polite" aria-atomic="true" className="mt-6 mb-8 text-center max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{slide.title}</h1>
          <p className="mt-3 text-base leading-6 text-kampmax-text-secondary">{slide.description}</p>
        </div>

        {/* Slide Indicator Dots with Prev/Next Controls */}
        <div className="flex items-center justify-center gap-4 mb-2">
          <button
            onClick={handlePrev}
            disabled={isFirst}
            aria-label="Previous slide"
            className={cn(
              "h-8 w-8 rounded-full border border-kampmax-border flex items-center justify-center transition-all",
              isFirst
                ? "opacity-30 cursor-not-allowed text-neutral-400"
                : "text-kampmax-text hover:bg-neutral-100 hover:border-neutral-300"
            )}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            {TOUR_SLIDES.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrentSlide(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={cn(
                  "h-2 rounded-full transition-all duration-300 cursor-pointer",
                  i === currentSlide
                    ? "w-8 bg-kampmax-blue"
                    : "w-2 bg-kampmax-border hover:bg-neutral-400"
                )}
              />
            ))}
          </div>

          <button
            onClick={handleNext}
            aria-label={isLast ? "Create account" : "Next slide"}
            className="h-8 w-8 rounded-full border border-kampmax-border flex items-center justify-center text-kampmax-text hover:bg-neutral-100 hover:border-neutral-300 transition-all"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </main>

      {/* Bottom Action Footer */}
      <footer className="px-6 pb-8 pt-2 max-w-xl mx-auto w-full space-y-3">
        <Button
          onClick={handleNext}
          variant="primary"
          size="lg"
          className="w-full flex items-center justify-center gap-2 shadow-sm font-semibold"
        >
          <span>{isLast ? "Create Account" : "Next"}</span>
          <ArrowRight className="h-4 w-4" />
        </Button>

        {!isLast && (
          <Button onClick={handleCreateAccount} variant="outline" size="lg" className="w-full">
            Create Account
          </Button>
        )}
        <div className="flex items-center justify-center gap-2 text-sm text-kampmax-text-secondary pt-1">
          <span>Already have an account?</span>
          <button
            onClick={handleSignIn}
            className="font-semibold text-kampmax-blue hover:text-kampmax-blue-dark transition-colors"
          >
            Sign in
          </button>
        </div>

      </footer>
    </div>
  );
}
