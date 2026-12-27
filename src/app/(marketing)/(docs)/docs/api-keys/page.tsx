import type { Metadata } from "next";
import Link from "next/link";
import { HelpArticle } from "@/features/marketing/components/docs/help-article";
import { docBySlug } from "@/shared/lib/docs-nav";
import { docMetadata } from "@/features/marketing/lib/article-metadata";

const doc = docBySlug("api-keys")!;

export const metadata: Metadata = docMetadata(doc);

export default function Page() {
  return (
    <HelpArticle
      slug={doc.slug}
      title="Your own API keys"
      intro="You can run PromptPrinter on your own model access. Then everything goes through your own provider account, without message limits."
    >
      <h2>Why use your own API key?</h2>
      <p>
        Without a key, your first three prompts run on my model access, but not
        after that: for everyone and without end, that would simply be
        unaffordable for a one-person project. If you add your own key, you pay
        for the model directly with your provider, and there&apos;s no message
        limit.
      </p>
      <p>
        That&apos;s also why PromptPrinter can stay free and isn&apos;t a trial:
        with your own key, it costs you nothing.
      </p>

      <h2>How do I get a free Gemini key?</h2>
      <p>
        If you don&apos;t have a key yet, Google&apos;s is the easiest way.
        Here&apos;s how to get one:
      </p>
      <ol>
        <li>
          Open{" "}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google AI Studio
          </a>{" "}
          and sign in with your Google account.
        </li>
        <li>
          Click <strong>Create API key</strong> and copy the key.
        </li>
        <li>
          Paste it into PromptPrinter, as described in the next section.
        </li>
      </ol>
      <p>
        Google&apos;s free access has limits, which you can see in AI Studio.
        About your data: according to Google&apos;s{" "}
        <a
          href="https://ai.google.dev/gemini-api/terms"
          target="_blank"
          rel="noopener noreferrer"
        >
          terms
        </a>
        , in the EU, Switzerland and the UK the rules of its paid services
        apply to the free access too. Elsewhere, Google may use input from the
        free access to improve its products.
      </p>

      <h2>How do I set up my API key?</h2>
      <p>
        Under <strong>Settings → Your own API keys</strong>, just paste your
        key; I recognise which provider it&apos;s from by the key itself.
        Before it&apos;s saved, it&apos;s used once as a test, so a typo or an
        expired key shows up straight away and not in the middle of your work.
      </p>

      <h2>Which providers are supported?</h2>
      <ul>
        <li>
          <strong>Anthropic</strong> (Claude)
        </li>
        <li>
          <strong>OpenAI</strong>
        </li>
        <li>
          <strong>Google Gemini</strong>
        </li>
        <li>
          <strong>Your own endpoint</strong>, for anything that speaks the
          OpenAI-compatible API: Z.ai, DeepSeek, Groq, OpenRouter, your own
          gateway. Here you also enter the address and the model name.
        </li>
      </ul>

      <h2>How is my API key stored?</h2>
      <p>
        Encrypted, with AES-256-GCM. The encryption key is kept on the server,
        outside the database, so a copy of the database alone doesn&apos;t
        yield usable keys. Your key is never shown again after saving; you can
        only replace or remove it.
      </p>

      <h2>What changes with your own key?</h2>
      <ul>
        <li>Your requests run through your provider account, not mine.</li>
        <li>
          After the three free prompts, you keep chatting without a message limit, see{" "}
          <Link href="/docs/plans-and-limits">Plans and limits</Link>.
        </li>
        <li>
          The hourly abuse protection stays in place; it protects the server,
          not the budget.
        </li>
        <li>The model costs appear on your bill from the provider.</li>
      </ul>

      <h2>What is checked for your own endpoint?</h2>
      <p>
        If you enter your own address, it must use <code>https</code> and
        point to a publicly reachable destination. Addresses that point into
        internal networks are rejected. This is a security measure against
        misuse of the server and can&apos;t be bypassed.
      </p>

      <h2>How do I remove my key?</h2>
      <p>
        You can delete a key at any time in the same settings. If you delete
        the last one, you only have the three free prompts left, as far as you
        haven&apos;t used them up; after that, no chat runs without a key. Your
        chats and projects are kept, and you can add a new key again at any
        time.
      </p>
    </HelpArticle>
  );
}
