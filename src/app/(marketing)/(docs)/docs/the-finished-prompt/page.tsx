import type { Metadata } from "next";
import Link from "next/link";
import { HelpArticle } from "@/features/marketing/components/docs/help-article";
import { docBySlug } from "@/shared/lib/docs-nav";
import { docMetadata } from "@/features/marketing/lib/article-metadata";

const doc = docBySlug("the-finished-prompt")!;

export const metadata: Metadata = docMetadata(doc);

export default function Page() {
  return (
    <HelpArticle
      slug={doc.slug}
      title="The finished prompt"
      intro="What you get at the end, how to take it with you and how to change it without starting over."
    >
      <h2>What&apos;s in the finished prompt?</h2>
      <p>
        The prompt always comes as one piece, in its own code block. It&apos;s
        built to stand on its own: the AI you paste it into doesn&apos;t need
        to have read your conversation:
      </p>
      <ul>
        <li>a clear role and framing</li>
        <li>the specific task</li>
        <li>the context the AI needs to know</li>
        <li>
          explicit constraints, including what the AI should <em>not</em> do
        </li>
        <li>the desired behaviour or output format</li>
      </ul>
      <p>
        The code block contains only the prompt itself, no explanations or
        comments from Finn. So you can paste it without editing it first.
      </p>

      <h2>How do I copy or export the prompt?</h2>
      <p>
        Above the code block is the <strong>Copy prompt</strong> button,
        that&apos;s the usual way. You can also copy any answer as a whole or
        download it as a Markdown file, handy if you want to keep the prompt
        with your notes or next to the code in your repo.
      </p>
      <p>
        To keep a whole chat, right-click it in the sidebar or in the chat list,
        or tap the <strong>…</strong> next to it, and choose{" "}
        <strong>Download as .md</strong>. The file holds every message in order;
        attachments are listed by name.
      </p>
      <p>
        You can also keep the prompt in your{" "}
        <Link href="/docs/saved-prompts">saved prompts</Link> and find it again
        later.
      </p>

      <h2>How do I change the prompt without starting over?</h2>
      <p>
        The most common mistake is opening a new chat for every change. Stay in
        the same conversation and just say what should be different:
      </p>
      <ul>
        <li>“Much shorter, that&apos;s too long for a first draft.”</li>
        <li>“Use Supabase instead of Firebase.”</li>
        <li>“Make the tone more matter-of-fact, less marketing.”</li>
        <li>“Add that old entries are archived instead of deleted.”</li>
      </ul>
      <p>
        Each time you get the complete revised prompt back. That way the latest
        answer in the chat is always the current version, and you never have to
        piece versions together.
      </p>

      <h2>Why does the prompt say <code>[your value]</code>?</h2>
      <p>
        If you see <code>[your value]</code> or something similar in square
        brackets, that&apos;s deliberate: a piece of information was missing
        there, and Finn deliberately doesn&apos;t guess. Fill in the gap
        yourself, or say in the chat what belongs there, and the prompt comes
        back complete.
      </p>

      <h2>How much of the conversation does Finn take into account?</h2>
      <p>
        Each answer takes the most recent messages of the conversation into
        account, not the complete history. That keeps costs down and
        doesn&apos;t get in the way in practice, because every answer contains
        the whole current prompt anyway. In a very long chat that has wandered
        far from where it started, it&apos;s still worth briefly repeating the
        key facts, or working in a <Link href="/docs/projects">project</Link>{" "}
        from the start.
      </p>
    </HelpArticle>
  );
}
