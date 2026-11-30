import { describe, expect, it } from "vitest";
import { isMailCooldownError, mailCooldownMessage, translateAuthError, UNKNOWN_AUTH_ERROR } from "./auth-errors";

describe("translateAuthError", () => {
  it("translates known Supabase error strings", () => {
    expect(translateAuthError("Invalid login credentials")).toBe("Wrong email or password");
    expect(translateAuthError("Email not confirmed")).toContain("not confirmed yet");
    expect(translateAuthError("User already registered")).toContain("already registered");
  });

  it("passes through an unrecognized message unchanged", () => {
    expect(translateAuthError("Something odd happened at db-3.internal")).toBe(UNKNOWN_AUTH_ERROR);
  });

  // M-10 (Audit 06.09.2026): GoTrues Mail-Cooldown meldet sich als "For
  // security purposes, you can only request this after N seconds." — eine
  // Form, die weder das Wort "rate limit" enthaelt noch vorher erkannt wurde
  // und deshalb roh auf Englisch durchgereicht wurde.
  describe("GoTrues Mail-Cooldown (M-10)", () => {
    it("erkennt die benannte rate-limit-Form", () => {
      expect(isMailCooldownError("Email rate limit exceeded")).toBe(true);
    });

    it("erkennt die unbenannte Cooldown-Form ohne das Wort 'rate limit'", () => {
      expect(
        isMailCooldownError("For security purposes, you can only request this after 51 seconds.")
      ).toBe(true);
    });

    it("haelt eine unverwandte Meldung nicht faelschlich fuer einen Cooldown", () => {
      expect(isMailCooldownError("Invalid login credentials")).toBe(false);
    });

    it("uebersetzt die Cooldown-Meldung, mit der genannten Wartezeit", () => {
      expect(translateAuthError("For security purposes, you can only request this after 51 seconds.")).toBe(
        "Please wait 51 more seconds before you request another email."
      );
    });

    it("faellt auf eine generische Meldung zurueck, wenn keine Sekundenzahl steckt", () => {
      expect(mailCooldownMessage("Email rate limit exceeded")).toBe(
        "Too many attempts, please wait a moment."
      );
    });

    // Nachtrag (Audit 06.09.2026, zweiter Durchgang): 0 ist eine gueltige,
    // aber falsy Sekundenzahl -- `seconds ? ... : ...` haette sie faelschlich
    // als "keine Zahl gefunden" behandelt.
    it("zeigt 0 Sekunden korrekt an, statt auf die generische Meldung zurueckzufallen", () => {
      expect(
        translateAuthError("For security purposes, you can only request this after 0 seconds.")
      ).toBe("Please wait 0 more seconds before you request another email.");
    });
  });
});
