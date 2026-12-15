import type { Metadata } from "next";
import { Suspense } from "react";
import { RoommateFinder } from "@/components/accommodation/RoommateFinder";

export const metadata: Metadata = { title: "Find a roommate | Kampmax" };

export default function Page() {
  return (
    <Suspense>
      <RoommateFinder />
    </Suspense>
  );
}
