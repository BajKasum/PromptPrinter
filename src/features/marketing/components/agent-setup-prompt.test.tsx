import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentSetup } from "./agent-setup";

const PROMPT = "Set it up.\n\nSteps:\n1. First\n   a command";
const setup = () => render(<AgentSetup prompt={PROMPT} hint="Paste it into your agent." />);
const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

describe("AgentSetup", () => {
  const writeText = vi.fn();
  const execCommand = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue(undefined);
    execCommand.mockReset().mockReturnValue(false);
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    document.execCommand = execCommand;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("zeigt den Prompt zugeklappt und kopiert genau den angezeigten Text", async () => {
    const { container } = setup();
    expect(container.querySelector("details")).not.toHaveAttribute("open");
    expect(screen.getByText("Read the prompt first").tagName).toBe("SUMMARY");
    await click("Copy prompt");
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(container.querySelector("pre")!.textContent);
    expect(writeText).toHaveBeenCalledWith(PROMPT);
  });

  it("meldet den Erfolg am Knopf und für Screenreader, danach ist der Knopf wieder bereit", async () => {
    setup();
    // The live region stands there before the click, otherwise a screen reader misses the change.
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await click("Copy prompt");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Prompt copied");
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole("button", { name: "Copy prompt" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("sagt sichtbar, wenn das Kopieren scheitert, und klappt den Prompt auf", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const { container } = setup();
    await click("Copy prompt");
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Copying didn't work.");
    expect(status).not.toHaveClass("sr-only");
    expect(status).not.toHaveTextContent("Prompt copied");
    expect(container.querySelector("details")).toHaveAttribute("open");
    expect(screen.getByRole("button", { name: "Copy prompt" })).toBeInTheDocument();
  });
});
