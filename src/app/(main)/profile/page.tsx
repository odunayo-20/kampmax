"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight, LogOut, Store, Package, Heart,
  CreditCard, Wallet, Bell, Shield, HelpCircle,
  Settings, Star, ChevronDown, Pencil, Clock, ShieldCheck,
  Ticket, CalendarPlus, FileText, Send, UserCog,
  Gift, Building2, Receipt, Lock, MapPinned, LocateFixed,
} from "lucide-react";
import { Avatar } from "@/components/atoms/Avatar";
import { PageContainer } from "@/components/layout/PageContainer";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import {
  ProfileStatCard,
  ProfileMenuGrid,
} from "@/components/profile";
import { SettingsGroup, SettingsRow } from "@/components/profile/SettingsGroup";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { fetchOrders } from "@/services/orders";
import { fetchWishlist } from "@/services/wishlist";
import { fetchLoyaltyAccount } from "@/services/loyalty";
import { useAuth } from "@/lib/auth-context";
import { useApp } from "@/lib/app-context";
import { fetchMyWallet } from "@/services/wallet";
import { formatNaira } from "@/lib/utils";
import { fetchMyProfile, mapBackendProfileToFrontend } from "@/services/profile";
import type { User } from "@/types";

export default function ProfilePage() {
  const router = useRouter();
  const { logout, status } = useAuth();
  const { selectedCampus } = useApp();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showVendorCard, setShowVendorCard] = useState(true);
  const isVendorUser = currentUser?.role === "vendor";
  const { data: vendor } = useQuery({
    queryKey: ["vendors", "me", currentUser?.id ?? ""],
    enabled: status === "authenticated" && isVendorUser,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await apiClient.get<{ storeName: string; rating: number; totalSales: number }>("/vendors/me");
      if (error || !data) throw error ?? new Error("No store");
      return data;
    },
  });

  const signedIn = status === "authenticated";
  const ordersQuery = useQuery({
    queryKey: ["profile", "orders"],
    enabled: signedIn,
    retry: false,
    queryFn: async () => {
      const res = await fetchOrders({ limit: 100 });
      if (res.error) throw res.error;
      return res;
    },
  });
  const walletQuery = useQuery({ queryKey: ["profile", "wallet"], enabled: signedIn, retry: false, queryFn: fetchMyWallet });
  const loyaltyQuery = useQuery({ queryKey: ["profile", "loyalty"], enabled: signedIn, retry: false, queryFn: fetchLoyaltyAccount });
  const wishlistQuery = useQuery({
    queryKey: ["profile", "wishlist-count"],
    enabled: signedIn,
    retry: false,
    queryFn: async () => {
      const res = await fetchWishlist();
      if (res.error) throw res.error;
      return res.total;
    },
  });

  useEffect(() => {
    if (status !== "authenticated") return;
    void fetchMyProfile().then(({ data }) => {
      if (data) setCurrentUser(mapBackendProfileToFrontend(data));
    });
  }, [status]);

  if (!currentUser) {
    return (
      <PageContainer>
        <div className="py-12 text-center text-sm text-kampmax-text-secondary">Loading profile...</div>
      </PageContainer>
    );
  }

  const orders = ordersQuery.data?.data ?? [];
  const orderCount = ordersQuery.data?.total;
  const wallet = walletQuery.data;
  const loyalty = loyaltyQuery.data;

  const activeOrders = orders.filter((o) =>
    ["placed", "confirmed", "preparing", "ready", "out_for_delivery"].includes(o.status)
  ).length;

  async function handleLogout() {
    if (!window.confirm("Are you sure you want to log out of your account?")) return;
    setLoggingOut(true);
    await logout();
    router.replace("/login");
  }

  return (
    <PageContainer className="space-y-4">
      <Breadcrumbs items={[{ label: "Profile" }]} />

      {/* Profile Header */}
      <div className="bg-white rounded-xl border border-kampmax-border overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-kampmax-navy to-kampmax-blue" />
        <div className="px-4 pb-4 -mt-8">
          <div className="flex items-end gap-3 mb-3">
            <div className="relative">
              <Avatar name={currentUser.name} size="lg" className="ring-4 ring-white" />
              <button
                onClick={() => router.push("/profile/edit")}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-kampmax-blue text-white flex items-center justify-center ring-2 ring-white"
              >
                <Pencil className="h-3 w-3" />
              </button>
            </div>
            <div className="flex-1 pt-6">
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-bold text-kampmax-text">
                  {currentUser.name}
                </h1>
                {currentUser.isVerified && (
                  <span className="text-[10px] bg-kampmax-blue/10 text-kampmax-blue px-1.5 py-0.5 rounded font-medium">
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-kampmax-text-secondary">
                {currentUser.department} &middot; {currentUser.level}
              </p>
              <p className="text-xs text-kampmax-text-secondary">
                {selectedCampus.name}
              </p>
            </div>
          </div>
          {currentUser.bio && (
            <p className="text-xs text-kampmax-text-secondary mb-3 line-clamp-2">
              {currentUser.bio}
            </p>
          )}
          <div className="flex items-center gap-1 text-[11px] text-kampmax-text-secondary">
            <Clock className="h-3 w-3" />
            <span>Joined {new Date(currentUser.joinedDate).toLocaleDateString("en-NG", { month: "short", year: "numeric" })}</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        <ProfileStatCard
          icon={<Package className="h-5 w-5" />}
          label="Orders"
          value={orderCount ?? "—"}
          onClick={() => router.push("/orders")}
        />
        <ProfileStatCard
          icon={<Heart className="h-5 w-5" />}
          label="Wishlist"
          value={wishlistQuery.data ?? "—"}
          onClick={() => router.push("/profile/wishlist")}
        />
        <ProfileStatCard
          icon={<Wallet className="h-5 w-5" />}
          label="Wallet"
          value={wallet ? formatNaira(wallet.balance) : "—"}
          onClick={() => router.push("/profile/wallet")}
        />
        <ProfileStatCard
          icon={<Star className="h-5 w-5" />}
          label="Points"
          value={loyalty ? loyalty.pointsBalance.toLocaleString() : "—"}
        />
      </div>

      {/* Loyalty */}
      <div className="bg-white rounded-xl border border-kampmax-border p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-kampmax-blue/10 text-kampmax-blue flex items-center justify-center">
          <Star className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-kampmax-text">
            {loyalty
              ? `${loyalty.pointsBalance.toLocaleString("en-NG")} ${loyalty.pointsBalance === 1 ? "point" : "points"} on Kampmax`
              : "Kampmax points"}
          </p>
          <p className="text-xs text-kampmax-text-secondary">
            {loyaltyQuery.isError
              ? "We couldn't load your points right now."
              : !loyalty
                ? "Loading your points…"
                : loyalty.lifetimeEarned > 0
                  ? `${loyalty.lifetimeEarned.toLocaleString("en-NG")} earned in total, on delivered orders`
                  : "Earn points on every delivered order"}
          </p>
        </div>
      </div>

      {/* Vendor Card */}
      {vendor && showVendorCard && (
        <div
          className="bg-kampmax-navy rounded-xl p-4 cursor-pointer"
          onClick={() => router.push("/vendor")}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
              <Store className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-white">
                {vendor.storeName}
              </h3>
              <p className="text-xs text-white/70">
                ⭐ {vendor.rating} &middot; {vendor.totalSales} sales
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowVendorCard(false);
              }}
              className="text-white/50 hover:text-white text-xs"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Quick Actions Grid */}
      <ProfileMenuGrid
        columns={3}
        items={[
          {
            icon: <Package className="h-5 w-5" />,
            label: "Orders",
            onClick: () => router.push("/orders"),
            badge: activeOrders > 0 ? activeOrders : undefined,
          },
          {
            icon: <Heart className="h-5 w-5" />,
            label: "Wishlist",
            onClick: () => router.push("/profile/wishlist"),
          },
          {
            icon: <Wallet className="h-5 w-5" />,
            label: "Wallet",
            onClick: () => router.push("/profile/wallet"),
          },
          // Seller-only screens, as on the mobile app.
          ...(vendor
            ? [
                {
                  icon: <Building2 className="h-5 w-5" />,
                  label: "Bank Accounts",
                  onClick: () => router.push("/vendor/financials/payouts"),
                },
                {
                  icon: <Receipt className="h-5 w-5" />,
                  label: "Statements",
                  onClick: () => router.push("/vendor/financials/statements"),
                },
              ]
            : []),
          {
            icon: <Bell className="h-5 w-5" />,
            label: "Notifications",
            onClick: () => router.push("/notifications"),
          },
          {
            icon: <Shield className="h-5 w-5" />,
            label: "Security",
            onClick: () => router.push("/profile/settings/security"),
          },
          {
            icon: <HelpCircle className="h-5 w-5" />,
            label: "Help",
            onClick: () => router.push("/profile/help"),
          },
          {
            icon: <Settings className="h-5 w-5" />,
            label: "Settings",
            onClick: () => router.push("/profile/settings"),
          },
        ]}
      />

      {/* Account Menu */}
      <SettingsGroup title="Account">
        <SettingsRow
          icon={<Pencil className="h-5 w-5" />}
          label="Edit Profile"
          description="Name, username, bio, campus info"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/edit")}
        />
        <SettingsRow
          icon={<Gift className="h-5 w-5" />}
          label="Invite Friends"
          description="Share your code, earn Kampmax credit"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/invite")}
        />
        <SettingsRow
          icon={<Store className="h-5 w-5" />}
          label="Stores I Follow"
          description="New items and offers from stores you follow"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/following")}
        />
        <SettingsRow
          icon={<Star className="h-5 w-5 text-amber-500" />}
          label="My Reviews & Ratings"
          description="Feedback you've left, to edit or remove"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/reviews")}
        />
        <SettingsRow
          icon={<FileText className="h-5 w-5" />}
          label="My CVs"
          description="The CVs you apply to jobs with"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/cvs")}
        />
        <SettingsRow
          icon={<Send className="h-5 w-5" />}
          label="My Applications"
          description="Internships and vacancies you applied to, and how each is going"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/applications")}
        />
        <SettingsRow
          icon={<MapPinned className="h-5 w-5" />}
          label="Saved Addresses"
          description="Where you get things delivered"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/addresses")}
        />
        <SettingsRow
          icon={<LocateFixed className="h-5 w-5" />}
          label="My Location"
          description="Used to show what's near you"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/location")}
        />
        <SettingsRow
          icon={<Ticket className="h-5 w-5" />}
          label="My Tickets"
          description="Event passes, QR scan codes"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/tickets")}
        />
        <SettingsRow
          icon={<CalendarPlus className="h-5 w-5" />}
          label="Event Organizer"
          description="Host events, sell tickets, scan entries"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/organizer")}
        />
        <SettingsRow
          icon={<UserCog className="h-5 w-5" />}
          label="Your Profiles"
          description="Store, services, freelancing, hiring"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/account/profiles")}
        />
        <SettingsRow
          icon={<ShieldCheck className="h-5 w-5 text-kampmax-blue" />}
          label="Identity Verification (NIN & BVN)"
          description={currentUser.isVerified ? "Verified student identity" : "Verify your NIN & student credentials"}
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push(vendor ? "/vendor/verification" : "/freelancer/verification")}
        />
      </SettingsGroup>

      {/* Preferences */}
      <SettingsGroup title="Preferences">
        <SettingsRow
          icon={<Bell className="h-5 w-5" />}
          label="Notification Settings"
          description="Manage alerts and push preferences"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/settings/notifications")}
        />
        <SettingsRow
          icon={<Lock className="h-5 w-5" />}
          label="Security & Password"
          description="Change your account password"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/settings/security")}
        />
        <SettingsRow
          icon={<CreditCard className="h-5 w-5" />}
          label="Payment Methods"
          description="How you pay on Kampmax"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/payment-methods")}
        />
      </SettingsGroup>

      {/* Support */}
      <SettingsGroup title="Support">
        <SettingsRow
          icon={<HelpCircle className="h-5 w-5" />}
          label="Help & Support"
          description="FAQs, the support desk and disputes"
          action={<ChevronRight className="h-4 w-4 text-kampmax-text-secondary" />}
          onClick={() => router.push("/profile/help")}
        />
      </SettingsGroup>

      {/* Logout */}
      <button
        onClick={handleLogout}
        disabled={loggingOut}
        className="w-full flex items-center justify-center gap-2 py-3.5 text-sm font-medium text-kampmax-error hover:bg-kampmax-error/10 rounded-xl border border-kampmax-error/20 transition-colors disabled:opacity-50"
      >
        {loggingOut ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 border-2 border-kampmax-error/30 border-t-kampmax-error rounded-full animate-spin" />
            Signing out...
          </span>
        ) : (
          <>
            <LogOut className="h-4 w-4" />
            Log out of Kampmax
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-kampmax-text-secondary pb-4">
        Kampmax v1.0 &middot; Campus Marketplace
      </p>
    </PageContainer>
  );
}

