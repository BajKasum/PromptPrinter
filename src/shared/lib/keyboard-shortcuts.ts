import type { Messages } from "@/shared/i18n/messages/de";
import { formatShortcut, type Shortcut } from "@/shared/lib/shortcuts";

// The one list of keyboard shortcuts. The dialog in the app (`?` key) and the public help page both read it, so the two
// can never drift apart again. It lives in shared/ because the help page sits under app/(marketing) and the dialog under
// shell/, and neither may import the other.
//
// The texts: each entry names a key under `shortcuts.actions` / `shortcuts.details` in the dictionaries. The dialog shows
// the active language, the help page is English only and reads the `en` dictionary.

/** A key in t.shortcuts.actions, the label comes from the dictionary of the active language. */
export type ShortcutActionKey = keyof Messages["shortcuts"]["actions"];

export type ShortcutKeys =
  /** Ctrl on Windows/Linux, ⌘ on the Mac, as in shortcuts.ts. */
  | { kind: "mod"; shortcut: Shortcut }
  /** One plain key, spelled the same on every platform: Enter, Esc, ?. */
  | { kind: "key"; label: string }
  /** Shift plus one plain key: Shift+Enter. */
  | { kind: "shift-key"; label: string };

export type ShortcutEntry = {
  id: ShortcutActionKey;
  keys: ShortcutKeys;
};

export const KEYBOARD_SHORTCUTS: ShortcutEntry[] = [
  { id: "commandPalette", keys: { kind: "mod", shortcut: { key: "k", shift: false } } },
  { id: "sidebar", keys: { kind: "mod", shortcut: { key: "b", shift: false } } },
  { id: "settings", keys: { kind: "mod", shortcut: { key: ",", shift: false } } },
  { id: "usage", keys: { kind: "mod", shortcut: { key: "u", shift: true } } },
  { id: "savedPrompts", keys: { kind: "mod", shortcut: { key: "s", shift: true } } },
  { id: "shortcutsDialog", keys: { kind: "key", label: "?" } },
  { id: "sendMessage", keys: { kind: "key", label: "Enter" } },
  { id: "lineBreak", keys: { kind: "shift-key", label: "Enter" } },
  { id: "close", keys: { kind: "key", label: "Esc" } },
];

/** The keys as the dialog shows them: one platform, the one in use. */
export function formatEntryKeys(entry: ShortcutEntry, mac: boolean, ctrlLabel = "Strg"): string {
  switch (entry.keys.kind) {
    case "mod":
      return formatShortcut(entry.keys.shortcut, mac, ctrlLabel);
    case "shift-key":
      return `Shift+${entry.keys.label}`;
    case "key":
      return entry.keys.label;
  }
}

/** The keys as the help page shows them: both platforms, because the reader may sit at either. */
export function helpEntryKeys(entry: ShortcutEntry): string {
  if (entry.keys.kind !== "mod") return formatEntryKeys(entry, false, "Ctrl");
  return `${formatShortcut(entry.keys.shortcut, true)} / ${formatShortcut(entry.keys.shortcut, false, "Ctrl")}`;
}
