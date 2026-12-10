/**
 * Customer support portal service — the CUSTOMER side of Module 56.
 *
 * Live HTTP client over the real ticket store (GET/POST /support/tickets),
 * ownership enforced server-side by the authenticated session. The admin
 * console talks to the same tickets via /admin/support/tickets — one
 * database, one record, one lifecycle — but each side now goes through its
 * own real endpoint rather than sharing an in-memory singleton.
 */
import { apiClient, type ApiError } from "@/lib/api-client";
import { uploadFileDirect } from "@/services/media";
import type {
  SupportCustomerCreateInput,
  SupportCustomerReplyInput,
  SupportAttachment,
  SupportCustomerService,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketDetail,
} from "@/types/admin";

function fail(error: ApiError, fallback: string): never {
  if (error.status === 401) {
    throw new Error("You're signed out. Sign in again to continue.");
  }
  throw new Error(error.message || fallback);
}

function normalizeTicket<T extends SupportTicket>(ticket: T): T {
  if (!ticket) return ticket;
  return {
    ...ticket,
    category: ((ticket.category || "other").toLowerCase()) as SupportTicketCategory,
    status: ((ticket.status || "open").toLowerCase()) as typeof ticket.status,
  };
}

/** The server stores name, media id, address, type and size; the screens also want an id and a kind. */
function normalizeAttachment(a: SupportAttachment): SupportAttachment {
  const mime = a.mimeType || "";
  return {
    ...a,
    id: a.id ?? a.mediaId ?? a.name,
    kind: a.kind ?? (mime.startsWith("image/") ? "image" : mime === "application/pdf" ? "pdf" : "other"),
    uploadedBy: a.uploadedBy ?? "customer",
  };
}

function normalizeDetail(detail: SupportTicketDetail | null): SupportTicketDetail | null {
  if (!detail || !detail.ticket) return detail;
  return {
    ...detail,
    ticket: normalizeTicket(detail.ticket),
    messages: (detail.messages ?? []).map((m) => ({
      ...m,
      attachments: (m.attachments ?? []).map(normalizeAttachment),
    })),
  };
}

/** What the backend's attachment DTO takes for one uploaded file. */
interface AttachmentPayload {
  name: string;
  mediaId: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Uploads the chosen files and returns what the ticket needs to refer to them. Files go up when the
 * request is sent (so backing out leaves nothing behind); a file that fails to upload stops the send
 * with a message, never sends the request without it.
 */
async function uploadAttachments(attachments: SupportAttachment[] | undefined): Promise<AttachmentPayload[]> {
  const out: AttachmentPayload[] = [];
  for (const a of attachments ?? []) {
    if (a.mediaId && a.url) {
      out.push({ name: a.name, mediaId: a.mediaId, url: a.url, mimeType: a.mimeType, sizeBytes: a.sizeBytes });
      continue;
    }
    if (!a.file) continue;
    const { data, error } = await uploadFileDirect(a.file, "supportAttachment");
    if (error || !data?.url) {
      throw new Error(error?.message || `Couldn't upload "${a.name}". Try again.`);
    }
    out.push({ name: a.name, mediaId: data.id, url: data.url, mimeType: a.mimeType, sizeBytes: a.sizeBytes });
  }
  return out;
}

export const supportService: SupportCustomerService = {
  async listMine() {
    const { data, error } = await apiClient.get<SupportTicket[]>("/support/tickets");
    if (error) fail(error, "Couldn't load your support requests.");
    return (data || []).map(normalizeTicket);
  },

  async getMine(_userId, id) {
    const { data, error } = await apiClient.get<SupportTicketDetail>(
      `/support/tickets/${encodeURIComponent(id)}`
    );
    if (error?.status === 404) return null;
    if (error) fail(error, "Couldn't load this request.");
    return normalizeDetail(data);
  },

  async createForCustomer(_userId, input: SupportCustomerCreateInput) {
    // 1. Ensure category is uppercase enum (ACCOUNT, MARKETPLACE, PAYMENTS, etc.)
    const categoryUpper = (input.category || "OTHER").toUpperCase();

    // 2. The related order or payment goes in the backend's own fields, not into the text.
    const attachments = await uploadAttachments(input.attachments);
    const payload: {
      category: string;
      subject: string;
      description: string;
      relatedType?: "order" | "transaction";
      relatedId?: string;
      attachments?: AttachmentPayload[];
    } = {
      category: categoryUpper,
      subject: input.subject.trim(),
      description: input.description.trim(),
    };
    if (input.related) {
      payload.relatedType = input.related.kind;
      payload.relatedId = input.related.id;
    }
    if (attachments.length > 0) payload.attachments = attachments;

    const { data, error } = await apiClient.post<typeof payload, SupportTicketDetail>(
      "/support/tickets",
      payload
    );
    if (error) fail(error, "Couldn't submit your request.");

    const normalized = normalizeDetail(data)!;
    return normalized;
  },

  async replyForCustomer(_userId, id, input: SupportCustomerReplyInput) {
    const attachments = await uploadAttachments(input.attachments);
    const { data, error } = await apiClient.post<{ body: string; attachments?: AttachmentPayload[] }, SupportTicketDetail>(
      `/support/tickets/${encodeURIComponent(id)}/reply`,
      attachments.length > 0 ? { body: input.body, attachments } : { body: input.body }
    );
    if (error?.status === 404) return null;
    if (error) fail(error, "Couldn't send your reply.");

    return normalizeDetail(data);
  },
};

export type {
  SupportCustomerService,
  SupportTicketDetail,
  SupportTicket,
  SupportMessage,
  SupportAttachment,
} from "@/types/admin";
