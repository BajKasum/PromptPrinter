import { AgentSetupPrompt } from "@/features/marketing/components/agent-setup-prompt";
import { messagesFor } from "@/server/i18n";
import { I18nProvider } from "@/shared/i18n/provider";

// "Copy prompt" on /skill, /terminal and /mcp, centred between the heading and the box with the steps by hand. The provider serves
// the copy hook, which takes its error message from the app's dictionary, without a provider that would be German.
const en = messagesFor("en");

export function AgentSetup({ prompt, hint }: { prompt: string; hint: string }) {
  return (
    <div className="container-x pb-12 md:pb-14">
      <I18nProvider locale="en" messages={en}>
        <AgentSetupPrompt prompt={prompt} hint={hint} />
      </I18nProvider>
    </div>
  );
}
