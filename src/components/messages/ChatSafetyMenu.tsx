"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Flag, MoreVertical, UserX } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { blockConfirm, blockDone } from "@/lib/chat-safety";
import { getRefusalMessage } from "@/lib/error-messages";
import { blockUser } from "@/services/messages-api";

/** The chat's "More" menu: report the chat, or block the other person. Sits in the dark header bar. */
export function ChatSafetyMenu({
  peerId,
  peerName,
  onReport,
  onNotice,
}: {
  peerId: string;
  peerName: string;
  onReport: () => void;
  /** Tells the page to show a line under the header (blocked, or why it failed). */
  onNotice: (text: string) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const block = async () => {
    setPending(true);
    try {
      await blockUser(peerId);
      void queryClient.invalidateQueries({ queryKey: ["blocks"] });
      onNotice(blockDone(peerName));
    } catch (e) {
      onNotice(getRefusalMessage(e));
    } finally {
      setPending(false);
      setAsking(false);
    }
  };

  const confirm = blockConfirm(peerName);
  const item = "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-kampmax-muted";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        className="rounded p-1 text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <MoreVertical className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-52 overflow-hidden rounded-xl border border-kampmax-border bg-white py-1 shadow-lg">
          <button
            role="menuitem"
            type="button"
            className={`${item} text-kampmax-text`}
            onClick={() => {
              setOpen(false);
              onReport();
            }}
          >
            <Flag className="h-4 w-4" aria-hidden /> Report
          </button>
          <button
            role="menuitem"
            type="button"
            className={`${item} text-kampmax-error`}
            onClick={() => {
              setOpen(false);
              setAsking(true);
            }}
          >
            <UserX className="h-4 w-4" aria-hidden /> <span className="truncate">Block {peerName}</span>
          </button>
        </div>
      )}
      <ConfirmDialog open={asking} title={confirm.title} body={confirm.body} confirmLabel={confirm.confirmLabel} destructive pending={pending} onConfirm={() => void block()} onCancel={() => setAsking(false)} />
    </div>
  );
}
