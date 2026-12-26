import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useShortcutsDialog } from "./use-shortcuts-dialog";
import { ShortcutsDialog } from "@/shell/components/shortcuts-dialog";
import { Dialog } from "@/shared/ui/dialog";

// Like the sidebar: the hook owns the state, the dialog only shows it.
function Harness({ otherDialog = false }: { otherDialog?: boolean }) {
  const { open, setOpen } = useShortcutsDialog();
  return (
    <>
      <textarea aria-label="Nachricht an Finn" />
      <div contentEditable aria-label="Notiz" suppressContentEditableWarning />
      <ShortcutsDialog open={open} onClose={() => setOpen(false)} />
      <Dialog open={otherDialog} onClose={() => {}} label="Anderes Fenster">
        <p>Inhalt</p>
      </Dialog>
    </>
  );
}

const dialog = () => screen.queryByRole("dialog", { name: "Tastaturkürzel" });

describe("useShortcutsDialog", () => {
  it("opens on ? and closes on ? again", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(dialog()).not.toBeInTheDocument();

    await user.keyboard("?");
    expect(dialog()).toBeInTheDocument();
    expect(screen.getByText("Befehlsleiste öffnen")).toBeInTheDocument();
    expect(screen.getByText("Gespeicherte Prompts öffnen")).toBeInTheDocument();

    await user.keyboard("?");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.keyboard("?");
    expect(dialog()).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("does nothing while typing in a text field, the ? stays a ?", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const field = screen.getByLabelText("Nachricht an Finn");
    await user.click(field);
    await user.keyboard("wirklich?");
    expect(field).toHaveValue("wirklich?");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("does nothing in a contenteditable element", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByLabelText("Notiz"));
    await user.keyboard("?");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("does nothing while another dialog is open", () => {
    render(<Harness otherDialog />);
    fireEvent.keyDown(window, { key: "?" });
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Anderes Fenster" })).toBeInTheDocument();
  });

  it("ignores ? with a modifier", () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: "?", ctrlKey: true });
    fireEvent.keyDown(window, { key: "?", metaKey: true });
    expect(dialog()).not.toBeInTheDocument();
  });
});
