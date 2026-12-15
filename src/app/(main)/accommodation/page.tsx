import type { Metadata } from "next";
import { Suspense } from "react";
import { AccommodationBrowser } from "@/components/accommodation/AccommodationBrowser";

export const metadata: Metadata = {
  title: "Student Accommodation | Kampmax",
  description: "Find available student rooms and apartments listed by approved agents.",
};

export default function AccommodationPage() {
  // The browser reads the saved-search link (?f=), which needs a boundary while the page is prepared.
  return (
    <Suspense fallback={null}>
      <AccommodationBrowser />
    </Suspense>
  );
}
