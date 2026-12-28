import type { Metadata } from "next";
import { HelpArticle } from "@/features/marketing/components/docs/help-article";
import { docBySlug } from "@/shared/lib/docs-nav";
import { docMetadata } from "@/features/marketing/lib/article-metadata";
import { KEYBOARD_SHORTCUTS, listedKeys } from "@/shared/lib/keyboard-shortcuts";
import { messagesFor } from "@/server/i18n";

const doc = docBySlug("keyboard-shortcuts")!;

export const metadata: Metadata = docMetadata(doc);

const { shell, shortcuts } = messagesFor("en");

/** "⌘ K" and "Ctrl + K", or the keys once where both systems use the same. */
function bothPlatforms(entry: (typeof KEYBOARD_SHORTCUTS)[number]): string[] {
  const mac = listedKeys(entry, true, shell.ctrlKey).join(" ");
  const others = listedKeys(entry, false, shell.ctrlKey).join(" + ");
  return "press" in entry ? [mac, others] : [others];
}

export default function Page() {
  return (
    <HelpArticle
      slug={doc.slug}
      title="Keyboard shortcuts"
      intro="A short list, on purpose, to get around without a mouse. In the app you can bring it up at any time with the ? key."
    >
      <div className="overflow-hidden rounded-xl border border-border">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border bg-surface">
              <th className="px-3 py-2.5 sm:px-4 text-[12px] font-mono uppercase tracking-[0.08em] text-tertiary">
                Shortcut
              </th>
              <th className="px-3 py-2.5 sm:px-4 text-[12px] font-mono uppercase tracking-[0.08em] text-tertiary">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {KEYBOARD_SHORTCUTS.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-0">
                {/* On the phone one system per line, side by side they would push the text out of the frame. */}
                <td className="whitespace-nowrap px-3 py-3.5 sm:px-4 align-top">
                  <div className="flex flex-col items-start gap-1.5 sm:flex-row">
                    {bothPlatforms(s).map((keys) => (
                      <kbd
                        key={keys}
                        className="rounded-md border border-border bg-surface px-2 py-0.5 text-[12.5px] font-mono text-foreground/80"
                      >
                        {keys}
                      </kbd>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-3.5 sm:px-4">
                  <span className="block text-[14px] font-medium text-foreground">
                    {shortcuts.items[s.id].what}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-[1.55] text-secondary">
                    {shortcuts.items[s.id].detail}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>What can the command palette do?</h2>
      <p>
        It&apos;s the one shortcut really worth remembering. There&apos;s
        deliberately no search box in the interface taking up space all the
        time; instead you bring up search with a single keystroke, type a few
        letters and you&apos;re where you wanted to go.
      </p>
      <p>
        It finds pages, chats, projects and saved prompts by their title. It
        can also do a few things straight away: start a new chat or project,
        switch between light and dark, change the language, show these
        shortcuts and open this help.
      </p>

      <h2>Are there keyboard shortcuts on a phone?</h2>
      <p>
        No, there are none on a phone. Navigation works through the menu icon
        at the top left, which opens the same chat and project list as the
        sidebar on a computer.
      </p>
    </HelpArticle>
  );
}
