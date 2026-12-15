import type { Metadata } from "next";
import { SavedAccommodationSearches } from "@/components/accommodation/SavedAccommodationSearches";

export const metadata: Metadata = { title: "Saved searches | Kampmax" };

export default function SavedAccommodationSearchesPage() {
  return <SavedAccommodationSearches />;
}
