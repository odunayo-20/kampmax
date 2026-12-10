"use client";

import { useEffect, useState } from "react";
import { Loader2, Lock, MessageSquareText } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { CASE_CHAT_PURPOSES, canOpenChat, type CaseChatPurpose } from "@/lib/admin/case-chats";
import { cn, formatDateTime } from "@/lib/utils";

type CaseType = "SUPPORT_TICKET" | "ORDER" | "ENGAGEMENT" | "BOOKING" | "ACCOMMODATION_REPORT";
type View = "window" | "full" | "live";

interface CaseChat {
  id: string;
  people: string[];
  messageCount: number;
  frozenAt: string;
}

interface OpenedChat {
  people: { id: string; name: string }[];
  messages: {
    id: string;
    senderId: string;
    content: string;
    sentAt: string;
    deleted: boolean;
    attachments: { type: string; url: string; filename: string | null }[];
  }[];
  reportedMessageId: string | null;
  total: number;
  scope: View;
}

export function CaseChatsPanel({ caseType, caseId }: { caseType: CaseType; caseId: string }) {
  const [chats, setChats] = useState<CaseChat[]>([]);

  useEffect(() => {
    let live = true;
    apiClient
      .get<CaseChat[]>(`/admin/case-chats?caseType=${caseType}&caseId=${encodeURIComponent(caseId)}`)
      .then(({ data, error }) => {
        if (live && !error) setChats(data);
      });
    return () => {
      live = false;
    };
  }, [caseType, caseId]);

  if (chats.length === 0) return null;

  return (
    <section aria-label="Saved chat" className="rounded-lg border border-kampmax-border bg-white">
      <div className="border-b border-kampmax-border px-4 py-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-kampmax-text">
          <MessageSquareText className="h-4 w-4 text-kampmax-text-secondary" />
          Chat saved with this case
        </h2>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-kampmax-text-secondary">
          <Lock className="h-3 w-3" />
          Opening a chat is logged with your name and reason.
        </p>
      </div>
      <ul className="divide-y divide-kampmax-border/70">
        {chats.map((chat) => (
          <ChatRow key={chat.id} chat={chat} />
        ))}
      </ul>
    </section>
  );
}

function ChatRow({ chat }: { chat: CaseChat }) {
  const [purpose, setPurpose] = useState<CaseChatPurpose | "">("");
  const [note, setNote] = useState("");
  const [opened, setOpened] = useState<OpenedChat | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (view: View) => {
    setLoading(true);
    setError(null);
    const { data, error: failed } = await apiClient.post<{ purpose: string; note?: string; view: View }, OpenedChat>(
      `/admin/case-chats/${chat.id}/open`,
      { purpose, note: note.trim() || undefined, view },
    );
    setLoading(false);
    if (failed) {
      setError(failed.message || "Couldn't open this chat.");
      return;
    }
    setOpened(data);
  };

  const nameOf = (id: string) => opened?.people.find((p) => p.id === id)?.name ?? "Unknown";

  return (
    <li className="p-4">
      <p className="text-sm font-medium text-kampmax-text">{chat.people.join(" and ")}</p>
      <p className="text-xs text-kampmax-text-secondary">
        {chat.messageCount} saved messages · kept {formatDateTime(chat.frozenAt)}
      </p>

      {!opened && (
        <div className="mt-3">
          <label className="text-xs font-medium text-kampmax-text" htmlFor={`why-${chat.id}`}>
            Why are you opening this chat?
          </label>
          <select
            id={`why-${chat.id}`}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value as CaseChatPurpose | "")}
            className="mt-1 w-full rounded-lg border border-kampmax-border bg-white px-3 py-2 text-xs focus:border-kampmax-blue focus:outline-none focus:ring-1 focus:ring-kampmax-blue"
          >
            <option value="">Choose a reason</option>
            {CASE_CHAT_PURPOSES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder={purpose === "OTHER" ? "Say why" : "Add a note (optional)"}
            className="mt-2 w-full resize-none rounded-lg border border-kampmax-border px-3 py-2 text-xs focus:border-kampmax-blue focus:outline-none focus:ring-1 focus:ring-kampmax-blue"
          />
          {error && <p className="mt-1 text-xs text-kampmax-error">{error}</p>}
          <button
            type="button"
            disabled={loading || !canOpenChat(purpose, note)}
            onClick={() => void open("window")}
            className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-kampmax-navy px-3 text-xs font-medium text-white hover:bg-kampmax-navy-light disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3 w-3 animate-spin" />}
            Open chat
          </button>
        </div>
      )}

      {opened && (
        <div className="mt-3">
          <ul className="max-h-96 space-y-2 overflow-y-auto rounded-lg bg-kampmax-muted/50 p-3">
            {opened.messages.map((m) => (
              <li
                key={m.id}
                className={cn(
                  "rounded-lg bg-white px-3 py-2 text-xs",
                  m.id === opened.reportedMessageId && "ring-2 ring-kampmax-gold",
                )}
              >
                <p className="flex justify-between gap-2 text-[11px] text-kampmax-text-secondary">
                  <span className="font-medium">{nameOf(m.senderId)}</span>
                  <span>{formatDateTime(m.sentAt)}</span>
                </p>
                <p className={cn("mt-1 whitespace-pre-wrap", m.deleted && "italic text-kampmax-text-secondary")}>
                  {m.content || (m.attachments.length ? "" : "No text")}
                  {m.deleted && " (deleted by the sender)"}
                </p>
                {m.attachments.map((a) => (
                  <a
                    key={a.url}
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block text-kampmax-blue underline"
                  >
                    {a.filename || a.type.toLowerCase()}
                  </a>
                ))}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between text-[11px] text-kampmax-text-secondary">
            <span>
              {opened.scope === "live"
                ? `Showing the ${opened.total} latest messages as they are now`
                : `Showing ${opened.messages.length} of ${opened.total} saved messages`}
            </span>
            <span className="flex gap-3">
              {opened.scope === "window" && opened.messages.length < opened.total && (
                <ViewButton busy={loading} label="Load the full saved thread" onClick={() => void open("full")} />
              )}
              {opened.scope !== "live" && (
                <ViewButton busy={loading} label="Show the thread as it is now" onClick={() => void open("live")} />
              )}
            </span>
          </div>
          {error && <p className="mt-1 text-xs text-kampmax-error">{error}</p>}
        </div>
      )}
    </li>
  );
}

function ViewButton({ label, busy, onClick }: { label: string; busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="font-medium text-kampmax-blue hover:underline disabled:opacity-50"
    >
      {busy ? "Loading…" : label}
    </button>
  );
}
