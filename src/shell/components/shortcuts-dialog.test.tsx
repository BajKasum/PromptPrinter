import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { KEYBOARD_SHORTCUTS } from "@/shared/lib/keyboard-shortcuts";
import { de } from "@/shared/i18n/messages/de";

describe("ShortcutsDialog", () => {
  it("lists every shortcut from the shared list", () => {
    render(<ShortcutsDialog open onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: de.shortcuts.title })).toBeInTheDocument();
    for (const entry of KEYBOARD_SHORTCUTS) {
      expect(screen.getByText(de.shortcuts.actions[entry.id])).toBeInTheDocument();
    }
    expect(screen.getByText("?")).toBeInTheDocument();
    expect(screen.getByText("Shift+Enter")).toBeInTheDocument();
  });

  it("closes through the close button", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ShortcutsDialog open onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: de.common.close }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows nothing while closed", () => {
    render(<ShortcutsDialog open={false} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
