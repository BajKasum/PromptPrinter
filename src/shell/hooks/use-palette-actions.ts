"use client";

import "client-only";

import { useMemo } from "react";
import { useTheme } from "next-themes";
import { CircleHelp, FolderPlus, Globe, Keyboard, MessageSquare, Moon, Sun, type LucideIcon } from "lucide-react";
import type { Shortcut } from "@/shared/lib/keyboard-shortcuts";
import { useLocale, useT } from "@/shared/i18n/provider";
import { announceNewChat } from "@/shared/lib/new-chat-signal";
import { fmt } from "@/shared/i18n/format";
import { LOCALES, LOCALE_NAMES } from "@/shared/i18n/locales";
import { useChangeLocale } from "@/shared/i18n/use-change-locale";

export type PaletteCommand = {
  id: string;
  label: string;
  group: string;
  Icon: LucideIcon;
  perform: () => void;
  /** This page's global shortcut, if it has one (shell/lib/nav.ts). */
  shortcut?: Shortcut;
};

/** What the palette can do besides jumping somewhere. Signing out is deliberately missing: Enter would hit it too easily. */
export function usePaletteActions({
  go,
  close,
  newProject,
  showShortcuts,
}: {
  /** Closes the palette and changes the page. */
  go: (href: string) => void;
  /** Closes the palette, the focus returns to where it was. */
  close: () => void;
  /** Opens the dialog for a new project. */
  newProject: () => void;
  /** Opens the list of keyboard shortcuts. */
  showShortcuts: () => void;
}): PaletteCommand[] {
  const t = useT();
  const locale = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const { change: changeLocale } = useChangeLocale();

  return useMemo(() => {
    const otherTheme = resolvedTheme === "light" ? "dark" : "light";
    const stay = (act: () => void) => () => {
      close();
      act();
    };
    const startNewChat = () => {
      go("/chats/new");
      announceNewChat();
    };
    const actions: Omit<PaletteCommand, "group">[] = [
      // One entry point, not two: there is only one chat (REDESIGN.md, Phase 2).
      { id: "new-chat", label: t.nav.newChat, Icon: MessageSquare, perform: startNewChat },
      { id: "new-project", label: t.projects.newProject, Icon: FolderPlus, perform: stay(newProject) },
      {
        id: "switch-theme",
        label: otherTheme === "light" ? t.palette.themeToLight : t.palette.themeToDark,
        Icon: otherTheme === "light" ? Sun : Moon,
        perform: stay(() => setTheme(otherTheme)),
      },
      ...LOCALES.filter((other) => other !== locale).map((other) => ({
        id: `language-${other}`,
        label: fmt(t.palette.changeLanguage, { name: LOCALE_NAMES[other] }),
        Icon: Globe,
        perform: stay(() => void changeLocale(other)),
      })),
      { id: "shortcuts", label: t.shortcuts.title, Icon: Keyboard, perform: stay(showShortcuts) },
      // A tab of its own, as in the account menu: unsent text in the chat stays where it is.
      {
        id: "help",
        label: t.nav.help,
        Icon: CircleHelp,
        perform: stay(() => window.open("/docs", "_blank", "noopener")),
      },
    ];
    return actions.map((action) => ({ ...action, group: t.palette.groupActions }));
  }, [t, locale, resolvedTheme, setTheme, changeLocale, go, close, newProject, showShortcuts]);
}
