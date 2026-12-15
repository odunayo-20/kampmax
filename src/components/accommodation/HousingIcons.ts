import { Bath, BedDouble, Car, Check, CookingPot, Droplets, ShieldCheck, Sofa, Users, Wifi, Zap, type LucideIcon } from "lucide-react";
import type { FactKind } from "@/lib/accommodation-text";

/** One icon per kind of fact, so a card and a listing page draw "2 beds" the same way. The app's HousingIcons does the same. */
const FACT_ICON: Record<FactKind, LucideIcon> = { bed: BedDouble, bath: Bath, furnishing: Sofa, sleeps: Users };

/** The icon for each seeded facility. A facility an admin adds later gets a plain tick. */
const AMENITY_ICON: Record<string, LucideIcon> = {
  electricity: Zap,
  "water-supply": Droplets,
  security: ShieldCheck,
  kitchen: CookingPot,
  bathroom: Bath,
  parking: Car,
  internet: Wifi,
};

export function factIcon(kind: FactKind): LucideIcon {
  return FACT_ICON[kind];
}

export function amenityIcon(slug: string): LucideIcon {
  return AMENITY_ICON[slug] ?? Check;
}
