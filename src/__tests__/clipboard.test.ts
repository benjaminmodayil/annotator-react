import { afterEach, describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "../clipboard";

const originalClipboardDescriptor =
  Object.getOwnPropertyDescriptor(window.navigator, "clipboard") ??
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(window.navigator),
    "clipboard"
  );

function stubClipboard(value: unknown) {
  Object.defineProperty(window.navigator, "clipboard", {
    value,
    configurable: true,
  });
}

function stubExecCommand(execCommand: (command: string) => boolean) {
  Object.defineProperty(document, "execCommand", {
    value: execCommand,
    configurable: true,
  });
}

afterEach(() => {
  if (originalClipboardDescriptor) {
    Object.defineProperty(
      window.navigator,
      "clipboard",
      originalClipboardDescriptor
    );
  } else {
    delete (window.navigator as unknown as Record<string, unknown>).clipboard;
  }
  delete (document as unknown as Record<string, unknown>).execCommand;
  document.body.innerHTML = "";
});

describe("copyTextToClipboard", () => {
  it("writes text through the async Clipboard API when available", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    stubClipboard({ writeText });

    await expect(
      copyTextToClipboard("annotation payload")
    ).resolves.toBeUndefined();

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("annotation payload");
    expect(document.querySelectorAll("textarea")).toHaveLength(0);
  });

  it("falls back to a temporary textarea and execCommand when the Clipboard API is missing", async () => {
    stubClipboard(undefined);
    const copies: { command: string; text: string }[] = [];
    stubExecCommand((command) => {
      const textarea = document.querySelector("textarea")!;
      copies.push({
        command,
        text: textarea.value.slice(
          textarea.selectionStart,
          textarea.selectionEnd
        ),
      });
      return true;
    });

    await copyTextToClipboard("fallback payload");

    expect(copies).toEqual([{ command: "copy", text: "fallback payload" }]);
    expect(document.querySelectorAll("textarea")).toHaveLength(0);
  });

  it("rejects when the execCommand fallback reports failure", async () => {
    stubClipboard(undefined);
    stubExecCommand(() => false);

    await expect(copyTextToClipboard("doomed payload")).rejects.toThrow(
      "Clipboard copy failed."
    );
  });

  it("rejects outside a browser environment", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("document", undefined);

    await expect(copyTextToClipboard("offline payload")).rejects.toThrow(
      "Clipboard is not available outside a browser environment."
    );

    vi.unstubAllGlobals();
  });
});
