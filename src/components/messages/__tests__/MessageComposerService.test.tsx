// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import type { FreelancerService } from "@/types/freelancer-services";

const send = vi.fn();
vi.mock("@/hooks/use-chat-outbox", () => ({ useChatOutbox: () => ({ draft: "", setDraft: vi.fn(), send, items: [] }) }));
vi.mock("@/components/ui/FallbackImage", () => ({ FallbackImage: () => null }));

import { MessageComposer } from "../MessageComposer";

const ID = "4e65979b-5e0e-444c-b477-249269bfc8b6";
const service = {
  id: ID,
  slug: "backend-development",
  userId: "profile-1",
  title: "Backend development",
  pricing: "fixed",
  price: 50000,
  deliveryUnit: "days",
  status: "published",
} as unknown as FreelancerService;

const box = () => screen.getByLabelText("Message") as HTMLTextAreaElement;
const sendButton = () => screen.getByRole("button", { name: /send message/i }) as HTMLButtonElement;

describe("MessageComposer with a staged service", () => {
  afterEach(cleanup);
  beforeEach(() => send.mockReset());

  it("shows the service and sends the text together with the marker", () => {
    const onClear = vi.fn();
    render(<MessageComposer conversationId="c1" stagedService={service} onClearService={onClear} />);

    expect(screen.getByText("Backend development")).toBeTruthy();
    fireEvent.change(box(), { target: { value: "Can you start Monday?" } });
    fireEvent.click(sendButton());

    expect(send).toHaveBeenCalledWith(`Can you start Monday?\n\nService: /freelancers/services/${ID}`);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("lets the buyer send the service on its own", () => {
    render(<MessageComposer conversationId="c1" stagedService={service} onClearService={vi.fn()} />);
    expect(sendButton().disabled).toBe(false);
    fireEvent.click(sendButton());
    expect(send.mock.calls[0][0]).toBe(`Service: /freelancers/services/${ID}`);
  });

  it("drops the service when the buyer removes it, and then needs text again", () => {
    const onClear = vi.fn();
    const { rerender } = render(<MessageComposer conversationId="c1" stagedService={service} onClearService={onClear} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove service from message" }));
    expect(onClear).toHaveBeenCalled();

    rerender(<MessageComposer conversationId="c1" stagedService={null} onClearService={onClear} />);
    expect(sendButton().disabled).toBe(true);
  });

  it("clears the box and the service as soon as the message is queued, since the thread now holds it", () => {
    const onClear = vi.fn();
    render(<MessageComposer conversationId="c1" stagedService={service} onClearService={onClear} />);
    fireEvent.change(box(), { target: { value: "hello there" } });
    fireEvent.click(sendButton());

    expect(send).toHaveBeenCalledTimes(1);
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(box().value).toBe("");
  });
});
