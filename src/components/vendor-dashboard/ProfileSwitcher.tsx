"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Check, LogOut, Plus, RefreshCw, Settings, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import {
  PROFILE_THEMES,
  hasProfile,
  useMyProfiles,
  type ProfileDefinition,
} from "@/hooks/use-my-profiles";
import { currentProfileFor, heldSubtitle, splitForSwitcher } from "@/lib/profile-switcher";

const CUSTOMER = { label: "Customer", sub: "Shop, book services and find jobs" };
const ITEM = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none disabled:opacity-60";

/** The coloured square that stands for a profile, the same colours the mobile app uses. */
function Tile({ definition, size = "md" }: { definition: ProfileDefinition | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11" : "h-9 w-9";
  if (!definition) {
    return (
      <span className={cn("flex shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600", box)} aria-hidden>
        <ShoppingBag className="h-5 w-5" />
      </span>
    );
  }
  const theme = PROFILE_THEMES[definition.id];
  const Icon = definition.icon;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-xl", theme.iconBg, theme.iconColor, box)} aria-hidden>
      <Icon className="h-5 w-5" />
    </span>
  );
}

function Spinner() {
  return <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-primary-600/30 border-t-primary-600" aria-hidden />;
}

function Group({ title }: { title: string }) {
  return <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{title}</p>;
}

function Row({
  definition,
  title,
  sub,
  tail,
  disabled,
  onClick,
}: {
  definition: ProfileDefinition | null;
  title: string;
  sub: string;
  tail?: React.ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" role="menuitem" className={ITEM} disabled={disabled} onClick={onClick}>
      <Tile definition={definition} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-neutral-900">{title}</span>
        <span className="block truncate text-xs text-neutral-500">{sub}</span>
      </span>
      {tail}
    </button>
  );
}

/**
 * Cross-vertical profile switcher shown in every activated dashboard's top bar. Laid out like the
 * mobile "Your profiles" screen: where you are now, the profiles you can move to (Customer first),
 * any that could not be checked, and the ones you could start. A profile only counts as held when the
 * backend says so, never because of which dashboard you happen to be viewing.
 */
export function ProfileSwitcher({ onClosed }: { onClosed?: () => void }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const profiles = useMyProfiles();
  const [checking, setChecking] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // The current profile comes from the URL alone, so a dashboard never reads "Customer" while the checks load.
  const current = currentProfileFor(pathname);
  const states = profiles.data;
  const { held, unchecked, available } = splitForSwitcher(states, current?.id ?? null);
  const currentSub = current ? (states ? heldSubtitle(current, states[current.id]) : current.description) : CUSTOMER.sub;

  const close = () => {
    setOpen(false);
    onClosed?.();
  };
  const go = (href: string) => {
    close();
    router.push(href);
  };

  // Re-check the backend on click so a stale list never sends someone to the wrong place:
  // a profile you hold opens its dashboard, one you don't opens its setup.
  const handleSwitch = async (p: ProfileDefinition) => {
    if (checking) return;
    setChecking(p.id);
    setSwitchError(null);
    try {
      const exists = hasProfile(await p.check());
      void queryClient.invalidateQueries({ queryKey: ["my-profiles"] });
      go(exists ? p.activeHref : p.onboardHref);
    } catch {
      setSwitchError(`Couldn't check your ${p.label} profile. Please try again.`);
    } finally {
      setChecking(null);
    }
  };

  // Escape closes and returns focus to the button; the arrow keys walk the rows.
  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
    items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const list = items();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const next = e.key === "ArrowDown" ? (at + 1) % list.length : (at - 1 + list.length) % list.length;
        list[next]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, profiles.isPending]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
      >
        <span className="scale-[0.8]">
          <Tile definition={current} />
        </span>
        <span className="hidden max-w-[10rem] truncate sm:inline">{current?.label ?? CUSTOMER.label}</span>
        <ChevronDown className="h-4 w-4" aria-hidden />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div
            ref={menuRef}
            role="menu"
            className="fixed inset-x-2 bottom-2 z-40 max-h-[80vh] overflow-y-auto rounded-2xl border border-kampmax-border bg-white p-2 shadow-xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
          >
            {/* Where you are now */}
            <div className="flex items-center gap-3 rounded-xl bg-neutral-50 px-3 py-3" aria-label="Current profile">
              <Tile definition={current} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-neutral-900">{current?.label ?? CUSTOMER.label}</span>
                <span className="block truncate text-xs text-neutral-500">{currentSub}</span>
              </span>
              <Check className="h-4 w-4 shrink-0 text-success-600" aria-label="You are here" />
            </div>

            {profiles.isPending ? (
              <div className="flex items-center justify-center py-6" role="status" aria-label="Checking your profiles">
                <Spinner />
              </div>
            ) : (
              <>
                <Group title="Switch to" />
                {current && <Row disabled={checking !== null} definition={null} title={CUSTOMER.label} sub={CUSTOMER.sub} onClick={() => go("/home")} />}
                {held.map((r) => (
                  <Row
                    disabled={checking !== null}
                    key={r.definition.id}
                    definition={r.definition}
                    title={r.definition.label}
                    sub={heldSubtitle(r.definition, r.state)}
                    tail={checking === r.definition.id ? <Spinner /> : undefined}
                    onClick={() => void handleSwitch(r.definition)}
                  />
                ))}
                {!current && held.length === 0 && <p className="px-2.5 py-2 text-xs text-neutral-500">You have no other profiles yet.</p>}

                {unchecked.length > 0 && (
                  <>
                    <Group title="Couldn't check" />
                    <p className="px-2.5 pb-1 text-xs text-warning-700">
                      We couldn&apos;t reach the server for {unchecked.length === 1 ? "this profile" : "these profiles"}. You may already have {unchecked.length === 1 ? "it" : "them"}, so check again before setting up a new one.
                    </p>
                    <button type="button" role="menuitem" className={cn(ITEM, "text-sm font-semibold text-primary-700")} disabled={profiles.isFetching} onClick={() => void profiles.refetch()}>
                      <RefreshCw className={cn("h-4 w-4", profiles.isFetching && "animate-spin")} aria-hidden />
                      {profiles.isFetching ? "Checking…" : "Check again"}
                    </button>
                    {unchecked.map((r) => (
                      <Row disabled={checking !== null} key={r.definition.id} definition={r.definition} title={r.definition.label} sub={r.definition.description} onClick={() => void handleSwitch(r.definition)} />
                    ))}
                  </>
                )}

                {available.length > 0 && (
                  <>
                    <Group title={held.length > 0 || current ? "Start something new" : "Earn or hire"} />
                    {available.map((r) => (
                      <Row
                    disabled={checking !== null}
                        key={r.definition.id}
                        definition={r.definition}
                        title={r.definition.onboardLabel}
                        sub={PROFILE_THEMES[r.definition.id].valueProp}
                        tail={checking === r.definition.id ? <Spinner /> : <Plus className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />}
                        onClick={() => void handleSwitch(r.definition)}
                      />
                    ))}
                  </>
                )}
              </>
            )}

            {switchError && (
              <p role="alert" className="px-2.5 py-1.5 text-xs text-red-600">
                {switchError}
              </p>
            )}

            <div className="mt-2 border-t border-kampmax-border pt-1">
              <button type="button" role="menuitem" className={cn(ITEM, "text-sm text-neutral-700")} onClick={() => go("/profile")}>
                <Settings className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
                Account settings
              </button>
              <button
                type="button"
                role="menuitem"
                className={cn(ITEM, "text-sm text-neutral-700")}
                onClick={() => {
                  close();
                  void logout();
                }}
              >
                <LogOut className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
                Sign out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
