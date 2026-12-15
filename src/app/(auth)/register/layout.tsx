import type { Metadata } from "next";
import { getSiteBaseUrl } from "@/lib/utils";

const TITLE = "Create your Kampmax account";
const DESCRIPTION =
  "Join Kampmax, the campus marketplace, services and freelance app for Nigerian students. Using a friend's invite code? Add it when you sign up and get credit after your first purchase.";

// The pages themselves are client components, so their title is set here. The preview tags are what
// WhatsApp, Telegram, X, Facebook and the rest show when an invite link (/register?ref=CODE) is pasted.
export function generateMetadata(): Metadata {
  const base = getSiteBaseUrl();
  return {
    // The picture comes from opengraph-image.tsx next to this file; its address is built from this.
    metadataBase: new URL(base),
    title: TITLE,
    description: DESCRIPTION,
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: `${base}/register`,
      type: "website",
      siteName: "Kampmax",
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
