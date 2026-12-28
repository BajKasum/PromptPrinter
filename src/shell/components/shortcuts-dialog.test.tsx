import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/shared/i18n/provider";
import { en } from "@/shared/i18n/messages/en";
import { KEYBOARD_SHORTCUTS } from "@/shared/lib/keyboard-shortcuts";
import { ShortcutsDialog } from "./shortcuts-dialog";

function open(platform: string) {
  vi.spyOn(navigator, "platform", "get").mockReturnValue(platform);
  const onClose = vi.fn();
  render(
    <I18nProvider locale="en" messages={en}>
      <ShortcutsDialog open onClose={onClose} />
    </I18nProvider>
  );
  const dialog = screen.getByRole("dialog", { name: en.shortcuts.title });
  const keys = (what: string) => {
    const row = within(dialog).getByText(what).closest("dt")!.parentElement!;
    return Array.from(row.querySelectorAll("kbd"), (key) => key.textContent);
  };
  return { dialog, keys, onClose };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ShortcutsDialog", () => {
  it("shows every entry of the list with its text and its keys", () => {
    const { dialog, keys } = open("Win32");
    expect(dialog.querySelectorAll("dt")).toHaveLength(KEYBOARD_SHORTCUTS.length);
    for (const { id } of KEYBOARD_SHORTCUTS) {
      expect(within(dialog).getByText(en.shortcuts.items[id].detail)).toBeInTheDocument();
      expect(keys(en.shortcuts.items[id].what).length, id).toBeGreaterThan(0);
    }
  });

  it("spells the keys out on Windows and Linux", () => {
    const { keys } = open("Win32");
    expect(keys(en.shortcuts.items.palette.what)).toEqual(["Ctrl", "K"]);
    expect(keys(en.shortcuts.items.usage.what)).toEqual(["Ctrl", "Shift", "U"]);
    expect(keys(en.shortcuts.items.overview.what)).toEqual(["?"]);
  });

  it("shows symbols on a Mac", () => {
    const { keys } = open("MacIntel");
    expect(keys(en.shortcuts.items.palette.what)).toEqual(["⌘", "K"]);
    expect(keys(en.shortcuts.items.usage.what)).toEqual(["⇧", "⌘", "U"]);
  });

  it("separates the keys for a screen reader", () => {
    const { dialog } = open("Win32");
    const row = within(dialog).getByText(en.shortcuts.items.usage.what).closest("dt")!.parentElement!;
    expect(row.querySelector("dd")).toHaveTextContent(/^Ctrl Shift U$/);
  });

  it("puts the focus on the close button, which closes", async () => {
    const { dialog, onClose } = open("Win32");
    const button = within(dialog).getByRole("button", { name: en.common.close });
    await waitFor(() => expect(button).toHaveFocus());
    fireEvent.click(button);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
