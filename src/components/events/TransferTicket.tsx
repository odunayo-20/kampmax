"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useTransferTicket } from "@/hooks/use-events";
import { recipientHandle } from "./event-format";

/** Hands an unused ticket to a friend. Their code starts working, ours stops. */
export function TransferTicket({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const send = useTransferTicket(ticketId);
  const [to, setTo] = useState("");
  const [asking, setAsking] = useState(false);
  const recipient = recipientHandle(to);

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold text-neutral-900">Send to someone else</h2>
      <p className="text-xs text-neutral-500">
        Can&apos;t make it? Hand this ticket to a friend. Your code stops working and theirs starts. If the event is
        cancelled, the refund goes to whoever paid.
      </p>
      <Input
        label="Friend's email or username"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        autoComplete="off"
      />
      {send.isError && (
        <p role="alert" className="text-xs font-medium text-error-700">
          {send.error.message || "We couldn't send the ticket."}
        </p>
      )}
      <Button variant="outline" disabled={!recipient} onClick={() => setAsking(true)}>
        Send ticket
      </Button>
      <ConfirmDialog
        open={asking}
        destructive
        title="Send this ticket?"
        body={`${recipient ?? ""} will get it and your code stops working. You can't take it back.`}
        confirmLabel="Send ticket"
        pending={send.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={() =>
          recipient &&
          send.mutate(recipient, {
            onSuccess: () => router.replace("/tickets"),
            onSettled: () => setAsking(false),
          })
        }
      />
    </section>
  );
}
