// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const send = vi.fn();
vi.mock("@/hooks/use-chat-outbox", () => ({
  useChatOutbox: () => ({ draft: "", setDraft: vi.fn(), send, items: [] }),
}));

import { MessageComposer } from "../MessageComposer";

const box = () => screen.getByLabelText("Message") as HTMLTextAreaElement;
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });

describe("MessageComposer keyboard", () => {
  beforeEach(() => {
    send.mockClear();
    render(<MessageComposer conversationId="c1" />);
  });

  it("sends on Enter", () => {
    type("hello");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("hello");
    // The message now lives in the thread, so the box is free for the next one.
    expect(box().value).toBe("");
  });

  it("does not send on Shift+Enter, leaving the newline to the textarea", () => {
    type("hello");
    const notPrevented = fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
    expect(send).not.toHaveBeenCalled();
    expect(notPrevented).toBe(true); // default (newline) not cancelled
  });

  it("does not send an empty or whitespace-only message", () => {
    type("   ");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(send).not.toHaveBeenCalled();
  });

  it("does not send while an IME is composing", () => {
    type("にほん");
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    expect(send).not.toHaveBeenCalled();
  });

  it("ignores other keys", () => {
    type("hello");
    fireEvent.keyDown(box(), { key: "a" });
    expect(send).not.toHaveBeenCalled();
  });
});
