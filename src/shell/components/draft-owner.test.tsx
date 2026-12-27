import { beforeEach, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { claimDrafts, clearAllDrafts, loadDraft, saveDraft } from "@/shared/lib/chat-drafts";
import { DraftOwner } from "./draft-owner";

// Whoever opens the app owns the drafts in this browser; after a session that merely expired nobody clicked "Sign out".

const KEY = "pp-chat-drafts:anna";

beforeEach(() => {
  window.localStorage.clear();
  claimDrafts("anna");
  saveDraft("anna", "new", "Annas Text");
});

it("räumt beim Öffnen die Entwürfe eines anderen Kontos weg, die eigenen bleiben", () => {
  render(<DraftOwner userId="anna" />);
  expect(loadDraft("anna", "new")).toBe("Annas Text");
  render(<DraftOwner userId="ben" />);
  expect(window.localStorage.getItem(KEY)).toBeNull();
});

it("erlaubt das Speichern nach einer neuen Anmeldung wieder", () => {
  clearAllDrafts();
  render(<DraftOwner userId="anna" />);
  saveDraft("anna", "new", "neu");
  expect(loadDraft("anna", "new")).toBe("neu");
});

it("hört auf das Abmelden in einem anderen Tab", () => {
  const { unmount } = render(<DraftOwner userId="anna" />);
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: null }));
  saveDraft("anna", "new", "zu spät");
  expect(window.localStorage.getItem(KEY)).toBeNull();
  unmount();
});
