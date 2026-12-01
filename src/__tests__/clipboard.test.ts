import { afterEach, describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "../clipboard";

type ClipboardOverride = {
  writeText?: (text: string) => Promise<void>;
};

const nativeClipboardDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  "clipboard"
);

function shadowClipboard(clipboard: ClipboardOverride | undefined) {
  Object.defineProperty(window.navigator, "clipboard", {
    value: clipboard,
    configurable: true,
  });
}

afterEach(() => {
  if (nativeClipboardDescriptor) {
    Object.defineProperty(
      window.navigator,
      "clipboard",
      nativeClipboardDescriptor
    );
  } else {
    Reflect.deleteProperty(window.navigator, "clipboard");
  }
  Reflect.deleteProperty(document, "execCommand");
});

describe("copyTextToClipboard", () => {
  it("writes through the async clipboard API when available", async () => {
    const writeText = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    shadowClipboard({ writeText });

    await copyTextToClipboard("agent prompt");

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("agent prompt");
    expect(document.body.querySelectorAll("textarea")).toHaveLength(0);
  });

  it("falls back to a temporary textarea and execCommand when the clipboard API is missing", async () => {
    shadowClipboard(undefined);
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", {
      value: execCommand,
      configurable: true,
    });

    await copyTextToClipboard("fallback prompt");

    expect(execCommand).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(document.body.querySelectorAll("textarea")).toHaveLength(0);
  });

  it("rejects when the execCommand fallback reports failure", async () => {
    shadowClipboard(undefined);
    Object.defineProperty(document, "execCommand", {
      value: vi.fn(() => false),
      configurable: true,
    });

    await expect(copyTextToClipboard("nope")).rejects.toThrow(
      "Clipboard copy failed."
    );
    expect(document.body.querySelectorAll("textarea")).toHaveLength(0);
  });
});
