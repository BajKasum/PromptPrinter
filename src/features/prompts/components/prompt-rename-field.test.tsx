import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TITLE_MAX } from "@/shared/lib/saved-prompts";
import { PromptRenameField } from "./prompt-rename-field";

const LONG = "x".repeat(TITLE_MAX + 6);

function renderField(current: string) {
  const onRename = vi.fn();
  const onCancel = vi.fn();
  function Field() {
    const [value, setValue] = useState(current);
    return (
      <PromptRenameField
        current={current}
        value={value}
        share={{ status: "private" }}
        onChange={setValue}
        onRename={onRename}
        onCancel={onCancel}
      />
    );
  }
  render(<Field />);
  return { onRename, onCancel, input: screen.getByRole("textbox") };
}

describe("PromptRenameField", () => {
  it("holds a title to the 72 characters that saving and importing use", async () => {
    expect(TITLE_MAX).toBe(72);
    const { input, onRename } = renderField("Old");
    expect(input).toHaveAttribute("maxlength", "72");

    const user = userEvent.setup();
    await user.clear(input);
    await user.type(input, `${"y".repeat(75)}{Enter}`);
    expect(onRename).toHaveBeenCalledExactlyOnceWith("y".repeat(72));
  });

  it("shortens a title that got past the field's own limit", () => {
    const { input, onRename } = renderField("Old");
    fireEvent.change(input, { target: { value: LONG } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRename).toHaveBeenCalledExactlyOnceWith(`${"x".repeat(71)}…`);
  });

  it.each([
    ["Enter", (input: HTMLElement) => fireEvent.keyDown(input, { key: "Enter" })],
    ["Escape", (input: HTMLElement) => fireEvent.keyDown(input, { key: "Escape" })],
    ["the tick", () => fireEvent.click(screen.getAllByRole("button")[0])],
  ])("leaves an existing longer title alone when closed with %s", (_, close) => {
    const { input, onRename, onCancel } = renderField(LONG);
    expect(input).toHaveValue(LONG);
    close(input);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onRename).not.toHaveBeenCalled();
  });
});
