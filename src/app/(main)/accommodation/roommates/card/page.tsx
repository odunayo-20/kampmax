import type { Metadata } from "next";
import { Suspense } from "react";
import { RoommateCardForm } from "@/components/accommodation/RoommateCardForm";

export const metadata: Metadata = { title: "My roommate card | Kampmax" };

export default function Page() {
  return (
    <Suspense>
      <RoommateCardForm />
    </Suspense>
  );
}
