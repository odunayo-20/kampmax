import type { Metadata } from "next";
import { Suspense } from "react";
import { RoommateRequests } from "@/components/accommodation/RoommateRequests";

export const metadata: Metadata = { title: "Roommate requests | Kampmax" };

export default function Page() {
  return (
    <Suspense>
      <RoommateRequests />
    </Suspense>
  );
}
