import { GuideShell } from "@/features/marketing/components/guide/guide-shell";
import { messagesFor } from "@/server/i18n";
import { I18nProvider } from "@/shared/i18n/provider";

// Die Prompting-Anleitung ist englisch wie die ganze Website. Der Provider gilt den Kopierknöpfen: ihr Hook nimmt
// seine Fehlermeldung aus dem Wörterbuch der App, ohne Provider wäre das Deutsch.
const en = messagesFor("en");

export default function PromptingGuideLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider locale="en" messages={en}>
      <GuideShell>{children}</GuideShell>
    </I18nProvider>
  );
}
