import {
  BellRing,
  CalendarHeart,
  BriefcaseBusiness,
  Coins,
  Gift,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  type LucideIcon,
} from "lucide-react";
import type { SettingsSectionKey } from "@/types/admin";

export interface SettingsSectionDef {
  key: SettingsSectionKey;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  {
    key: "general",
    label: "General",
    description: "Platform identity and support contact details.",
    icon: Settings,
  },
  {
    key: "marketplace",
    label: "Marketplace",
    description: "Commission, approvals and cancellation rules.",
    icon: Store,
  },
  {
    key: "orders",
    label: "Orders",
    description: "Delivery, pickup stations and order timeouts.",
    icon: ShoppingBag,
  },
  {
    key: "financial",
    label: "Financial",
    description: "Fees, withdrawal limits and payout schedule.",
    icon: Coins,
  },
  {
    key: "postings",
    label: "Posting fees",
    description: "What employers pay to publish vacancies and internships.",
    icon: BriefcaseBusiness,
  },
  {
    key: "referrals",
    label: "Invite friends",
    description: "Credit for inviting friends: rewards, hold, caps and budget.",
    icon: Gift,
  },
  {
    key: "loyalty",
    label: "Loyalty",
    description: "Points earning, redemption caps and expiry.",
    icon: Coins,
  },
  {
    key: "notifications",
    label: "Notifications",
    description: "Which platform events alert the admin team.",
    icon: BellRing,
  },
  {
    key: "occasions",
    label: "Occasion messages",
    description: "Birthday, new month and Monday messages: on or off, and the wording.",
    icon: CalendarHeart,
  },
  {
    key: "security",
    label: "Security",
    description: "Sessions, two-factor and password policy.",
    icon: ShieldCheck,
  },
];
