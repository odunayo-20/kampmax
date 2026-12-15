/**
 * Messages the person has sent that the server has not confirmed yet, and the drafts they left behind,
 * kept in this browser (per signed-in account) so a reload or a closed tab loses neither.
 */
import { useSyncExternalStore } from "react";

export interface OutboxItem {
  localId: string;
  conversationId: string;
  /** What goes to the server, including any service marker. */
  text: string;
  createdAt: string;
  status: "sending" | "failed";
  /** Why the last try failed, in plain words. */
  error?: string;
}

export function newOutboxItem(conversationId: string, text: string, now = new Date(), random = Math.random): OutboxItem {
  return {
    localId: `local-${now.getTime()}-${random().toString(36).slice(2, 8)}`,
    conversationId,
    text,
    createdAt: now.toISOString(),
    status: "sending",
  };
}

/** One chat's unconfirmed messages, oldest first (the order the thread reads in). */
export function outboxFor(items: readonly OutboxItem[], conversationId: string): OutboxItem[] {
  return items.filter((i) => i.conversationId === conversationId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** After a reload nobody knows how a send ended, so it is offered again rather than shown as still sending. */
export function afterRestart(items: readonly OutboxItem[]): OutboxItem[] {
  return items.map((i) => (i.status === "sending" ? { ...i, status: "failed" as const, error: undefined } : i));
}

/** Clock drift between this device and the server. */
const CLOCK_SLACK_MS = 5 * 60_000;

/** Whether the thread already holds this message from the person: an earlier try got through and only the answer was lost. */
export function alreadySent(
  item: Pick<OutboxItem, "text" | "createdAt">,
  thread: readonly { senderId: string; text: string; createdAt: string }[],
  userId: string | null | undefined
): boolean {
  if (!userId) return false;
  const since = new Date(item.createdAt).getTime() - CLOCK_SLACK_MS;
  return thread.some(
    (m) => m.senderId === userId && m.text.trim() === item.text.trim() && new Date(m.createdAt).getTime() >= since
  );
}

/** What the inbox shows for a chat with an unsent draft. Null when the draft is empty. */
export function draftPreview(draft: string | undefined): string | null {
  const t = draft?.replace(/\s+/g, " ").trim();
  return t ? t : null;
}

// ── The saved state ────────────────────────────────────────────

interface OutboxState {
  userId: string | null;
  drafts: Record<string, string>;
  items: OutboxItem[];
}

const EMPTY: OutboxState = { userId: null, drafts: {}, items: [] };
const keyFor = (userId: string) => `kampmax_chat_outbox:${userId}`;

let state: OutboxState = EMPTY;
const listeners = new Set<() => void>();

function commit(next: OutboxState) {
  state = next;
  if (next.userId && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(keyFor(next.userId), JSON.stringify({ drafts: next.drafts, items: next.items }));
    } catch {
      // Storage full or blocked: the chat still works, it just will not survive a reload.
    }
  }
  listeners.forEach((l) => l());
}

/** Switches to this account's saved state; a different account on the same browser never sees it. */
function loadFor(userId: string | null) {
  if (state.userId === userId) return;
  if (!userId || typeof window === "undefined") {
    state = EMPTY;
    return;
  }
  let saved: { drafts?: Record<string, string>; items?: OutboxItem[] } = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(keyFor(userId)) ?? "{}");
  } catch {
    saved = {};
  }
  state = { userId, drafts: saved.drafts ?? {}, items: afterRestart(saved.items ?? []) };
}

export const chatOutbox = {
  setDraft(conversationId: string, text: string) {
    if ((state.drafts[conversationId] ?? "") === text) return;
    const drafts = { ...state.drafts };
    if (text.trim()) drafts[conversationId] = text;
    else delete drafts[conversationId];
    commit({ ...state, drafts });
  },
  add: (item: OutboxItem) => commit({ ...state, items: [...state.items, item] }),
  patch: (localId: string, patch: Partial<OutboxItem>) =>
    commit({ ...state, items: state.items.map((i) => (i.localId === localId ? { ...i, ...patch } : i)) }),
  remove: (localId: string) => commit({ ...state, items: state.items.filter((i) => i.localId !== localId) }),
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** This account's drafts and unconfirmed messages; re-renders when they change. */
export function useChatOutboxState(userId: string | null): OutboxState {
  loadFor(userId);
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}
