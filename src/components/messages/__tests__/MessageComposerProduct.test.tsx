// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";

const send = vi.fn();
vi.mock("@/hooks/use-chat-outbox", () => ({ useChatOutbox: () => ({ draft: "", setDraft: vi.fn(), send, items: [] }) }));
vi.mock("../ChatRefCard", () => ({ ChatRefCard: () => <div>product card</div> }));

import { MessageComposer } from "../MessageComposer";

const ID = "4e65979b-5e0e-444c-b477-249269bfc8b6";

describe("MessageComposer opened from a product", () => {
  afterEach(cleanup);
  beforeEach(() => send.mockReset());

  it("sends a ready-made question together with the product, and lets go of the product", () => {
    const onClear = vi.fn();
    render(<MessageComposer conversationId="c1" stagedProductId={ID} onClearProduct={onClear} />);
    fireEvent.click(screen.getByRole("button", { name: "Is this still available?" }));
    expect(send).toHaveBeenCalledWith(`Is this still available?\n\nProduct: /marketplace/${ID}`);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("sends typed words with the product, and lets the product go alone", () => {
    const onClear = vi.fn();
    render(<MessageComposer conversationId="c1" stagedProductId={ID} onClearProduct={onClear} />);
    const send_ = screen.getByRole("button", { name: /send message/i }) as HTMLButtonElement;
    expect(send_.disabled).toBe(false);
    fireEvent.click(send_);
    expect(send).toHaveBeenCalledWith(`Product: /marketplace/${ID}`);
    expect(onClear).toHaveBeenCalled();
  });

  it("shows no product row when nothing is staged", () => {
    render(<MessageComposer conversationId="c1" />);
    expect(screen.queryByText("product card")).toBeNull();
  });
});
