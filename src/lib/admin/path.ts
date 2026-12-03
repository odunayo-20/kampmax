/**
 * The public address of the admin console.
 *
 * The pages live in `src/app/admin`, but visitors reach them at `/<secret>`, where the secret
 * is `NEXT_PUBLIC_ADMIN_PATH` (set at build time). `src/proxy.ts` maps the secret address to the
 * real route and answers 404 for a direct `/admin` request. All admin page links go through
 * `@/lib/admin/nav`, which uses these helpers, so the code keeps writing "/admin/..." and the
 * browser shows the secret one. Backend API paths such as "/admin/users" are NOT page links
 * and never pass through here.
 */

/** The real folder name under src/app. Not changeable without moving the folder. */
export const ADMIN_ROUTE = "admin";

/** A path segment: letters, digits, "-" and "_", at least 8 long so it cannot clash with a real route. */
const VALID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]{7,}$/;

/** The secret segment, or "admin" when none is configured (development and tests only). */
export function resolveAdminPath(value: string | undefined = process.env.NEXT_PUBLIC_ADMIN_PATH): string {
  const trimmed = (value ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return ADMIN_ROUTE;
  if (!VALID_SEGMENT.test(trimmed) || trimmed.toLowerCase() === ADMIN_ROUTE) {
    throw new Error(
      "NEXT_PUBLIC_ADMIN_PATH must be one path segment of at least 8 letters, digits, '-' or '_' (and not 'admin')."
    );
  }
  return trimmed;
}

export const ADMIN_PATH = resolveAdminPath();

const INTERNAL_PREFIX = `/${ADMIN_ROUTE}`;
const PUBLIC_PREFIX = `/${ADMIN_PATH}`;

function swapPrefix(path: string, from: string, to: string): string {
  if (from === to) return path;
  if (path === from) return to;
  if (path.startsWith(`${from}/`) || path.startsWith(`${from}?`) || path.startsWith(`${from}#`)) {
    return to + path.slice(from.length);
  }
  return path;
}

/** "/admin/users?x=1" -> "/<secret>/users?x=1". Anything that is not an admin page path is returned as is. */
export function toPublicAdminPath(path: string): string {
  return swapPrefix(path, INTERNAL_PREFIX, PUBLIC_PREFIX);
}

/** "/<secret>/users" -> "/admin/users", so active-link checks can keep comparing with "/admin/...". */
export function toInternalAdminPath(path: string): string {
  return swapPrefix(path, PUBLIC_PREFIX, INTERNAL_PREFIX);
}
