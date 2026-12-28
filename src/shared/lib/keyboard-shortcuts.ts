import type { Messages } from "@/shared/i18n/messages/de";

// The app's keyboard shortcuts, the one list. The dialog in the app (shell/components/shortcuts-dialog.tsx) and the help page
// /docs/keyboard-shortcuts show it, the listeners and the navigation (shell/lib/nav.ts) take their keys from it. The texts stand in the
// dictionaries under `shortcuts.items`, the help page reads the English ones.

/** A key together with Ctrl or ⌘. */
export type Shortcut = {
  /** `KeyboardEvent.key` in lower case. */
  key: string;
  shift: boolean;
};

export type ShortcutId = keyof Messages["shortcuts"]["items"];

/** The shortcuts with Ctrl or ⌘, by the name of what they do. Why these keys: shell/lib/shortcuts.ts. */
export const MOD_SHORTCUTS = {
  palette: { key: "k", shift: false },
  sidebar: { key: "b", shift: false },
  settings: { key: ",", shift: false },
  usage: { key: "u", shift: true },
  savedPrompts: { key: "s", shift: true },
} satisfies Partial<Record<ShortcutId, Shortcut>>;

/** Opens and closes the list in the app. */
export const OVERVIEW_KEY = "?";

type ListedShortcut = { id: ShortcutId; press: Shortcut } | { id: ShortcutId; keys: readonly string[] };

export const KEYBOARD_SHORTCUTS: readonly ListedShortcut[] = [
  { id: "palette", press: MOD_SHORTCUTS.palette },
  { id: "sidebar", press: MOD_SHORTCUTS.sidebar },
  { id: "settings", press: MOD_SHORTCUTS.settings },
  { id: "usage", press: MOD_SHORTCUTS.usage },
  { id: "savedPrompts", press: MOD_SHORTCUTS.savedPrompts },
  { id: "overview", keys: [OVERVIEW_KEY] },
  { id: "send", keys: ["Enter"] },
  { id: "lineBreak", keys: ["Shift", "Enter"] },
  { id: "close", keys: ["Esc"] },
];

/** The keys to press, one entry each: macOS shows symbols (⇧ ⌘ U), all others the spelled-out key. */
export function shortcutKeys(shortcut: Shortcut, mac: boolean, ctrlLabel: string): string[] {
  const key = shortcut.key.toUpperCase();
  if (mac) return shortcut.shift ? ["⇧", "⌘", key] : ["⌘", key];
  return shortcut.shift ? [ctrlLabel, "Shift", key] : [ctrlLabel, key];
}

/** The keys of an entry in the list. */
export function listedKeys(entry: ListedShortcut, mac: boolean, ctrlLabel: string): readonly string[] {
  return "press" in entry ? shortcutKeys(entry.press, mac, ctrlLabel) : entry.keys;
}
