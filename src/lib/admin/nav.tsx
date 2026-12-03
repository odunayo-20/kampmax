"use client";

import { useMemo, type ComponentProps } from "react";
import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { toInternalAdminPath, toPublicAdminPath } from "./path";

/**
 * Drop-in replacements for next/link and next/navigation inside the admin console.
 * Code keeps writing "/admin/..."; the browser gets the secret address (see ./path.ts).
 */
export { useParams, useSearchParams } from "next/navigation";

type LinkProps = ComponentProps<typeof NextLink>;

export function Link({ href, ...rest }: LinkProps) {
  const mapped = typeof href === "string"
    ? toPublicAdminPath(href)
    : { ...href, pathname: href.pathname ? toPublicAdminPath(href.pathname) : href.pathname };
  return <NextLink href={mapped} {...rest} />;
}

/** The current path in its "/admin/..." form, whichever address the browser shows. */
export function usePathname(): string {
  const pathname = useNextPathname();
  return pathname ? toInternalAdminPath(pathname) : pathname;
}

export function useRouter() {
  const router = useNextRouter();
  return useMemo(
    () => ({
      ...router,
      // Forward the remaining arguments untouched so callers behave exactly as with next/navigation.
      push: (href: string, ...rest: [options?: Parameters<typeof router.push>[1]]) =>
        router.push(toPublicAdminPath(href), ...rest),
      replace: (href: string, ...rest: [options?: Parameters<typeof router.replace>[1]]) =>
        router.replace(toPublicAdminPath(href), ...rest),
      prefetch: (href: string, ...rest: [options?: Parameters<typeof router.prefetch>[1]]) =>
        router.prefetch(toPublicAdminPath(href), ...rest),
    }),
    [router]
  );
}
