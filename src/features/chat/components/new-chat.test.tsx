import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NewChat } from "./new-chat";
import { claimDrafts, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";

// A text from outside (`#idea=`, idea-handoff.ts) in the new chat: in the input, never sent, never over someone's own text.

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/shared/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const ANNA = "user-anna";
const box = () => screen.getByRole("textbox");
const visit = (hash: string) => window.history.replaceState(null, "", `/chats/new${hash}`);
const fetchMock = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  claimDrafts(ANNA);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  visit("");
  vi.unstubAllGlobals();
});

describe("Text von aussen im neuen Chat", () => {
  it("steht als reiner Text im Eingabefeld, wird nicht gesendet und verschwindet aus der Adresse", async () => {
    visit("#idea=%3Cb%3EBrief%3C%2Fb%3E");
    render(<NewChat userId={ANNA} />);
    expect(box()).toHaveValue("<b>Brief</b>");
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("wird zum Entwurf und ist nach dem Neuladen noch da, auch unter StrictMode", () => {
    visit("#idea=Brief");
    render(<NewChat userId={ANNA} />, { wrapper: StrictMode }).unmount();
    visit("");
    render(<NewChat userId={ANNA} />);
    expect(box()).toHaveValue("Brief");
  });

  it("überschreibt einen vorhandenen Entwurf nicht", () => {
    saveDraft(ANNA, "new", "mein Text");
    visit("#idea=Brief");
    const page = render(<NewChat userId={ANNA} />);
    expect(box()).toHaveValue("Brief");
    fireEvent.change(box(), { target: { value: "Brief, geändert" } });
    page.unmount();
    expect(loadDraft(ANNA, "new")).toBe("mein Text");
    visit("");
    render(<NewChat userId={ANNA} />);
    expect(box()).toHaveValue("mein Text");
  });

  it("lässt den gewählten Ausgangspunkt stehen", () => {
    visit("#idea=Brief");
    render(<NewChat userId={ANNA} initialInput="Pass diesen Prompt an:" />);
    expect(box()).toHaveValue("Pass diesen Prompt an:");
    expect(loadDraft(ANNA, "new")).toBeNull();
  });

  it("kommt auch ohne Entwurfsspeicher an", () => {
    visit("#idea=Brief");
    render(<NewChat />);
    expect(box()).toHaveValue("Brief");
  });

  it("bleibt im privaten Chat im Feld, aber nicht im Browser", () => {
    visit("#idea=Brief");
    render(<NewChat userId={ANNA} />);
    fireEvent.click(screen.getByRole("button", { name: /Privat/ }));
    expect(box()).toHaveValue("Brief");
    expect(loadDraft(ANNA, "new")).toBeNull();
  });
});
