/**
 * What the top-bar profile switcher shows: which profile you are in, and the rest split the way the
 * mobile "Your profiles" screen splits them (held, couldn't check, could start).
 */

import { PROFILE_DEFINITIONS, type ProfileDefinition, type ProfileId, type ProfileState } from "@/hooks/use-my-profiles";

export interface ProfileRow {
  definition: ProfileDefinition;
  state: ProfileState;
}

/** The profile whose dashboard the address belongs to, or null for the customer side. */
export function currentProfileFor(pathname: string): ProfileDefinition | null {
  return (
    PROFILE_DEFINITIONS.find((p) => {
      const base = p.activeHref.split("/dashboard")[0];
      return pathname === base || pathname.startsWith(base + "/");
    }) ?? null
  );
}

/** Profiles other than the current one, in three groups. Before the checks answer, every profile is "unknown" and shows nowhere. */
export function splitForSwitcher(
  states: Record<ProfileId, ProfileState> | undefined,
  currentId: ProfileId | null
): { held: ProfileRow[]; unchecked: ProfileRow[]; available: ProfileRow[] } {
  const rows: ProfileRow[] = states ? PROFILE_DEFINITIONS.map((definition) => ({ definition, state: states[definition.id] })) : [];
  const others = rows.filter((r) => r.definition.id !== currentId);
  return {
    held: others.filter((r) => r.state.status === "active"),
    unchecked: others.filter((r) => r.state.status === "error"),
    available: others.filter((r) => r.state.status === "none"),
  };
}

/** The line under a held profile's name: the store or business name, else what the profile is for. */
export function heldSubtitle(definition: ProfileDefinition, state: ProfileState): string {
  return (state.status === "active" && state.sub) || definition.description;
}
