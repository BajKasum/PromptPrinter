import type { Metadata } from "next";
import Link from "next/link";
import { HelpArticle } from "@/features/marketing/components/docs/help-article";
import { docBySlug } from "@/shared/lib/docs-nav";
import { docMetadata } from "@/features/marketing/lib/article-metadata";

const doc = docBySlug("getting-started")!;

export const metadata: Metadata = docMetadata(doc);

export default function Page() {
  return (
    <HelpArticle
      slug={doc.slug}
      title="Getting started"
      intro="From an empty account to your first finished prompt takes three steps. It shouldn't take more than a few minutes."
    >
      <h2>1. Create an account</h2>
      <p>
        On <Link href="/signup">the sign-up page</Link> you sign up with your
        email and a password (at least eight characters), or directly with
        Google or GitHub.
      </p>
      <p>
        After signing in, you land straight in an empty chat. No setup wizard,
        no questionnaires, you can start right away.
      </p>

      <h2>2. Describe what you need</h2>
      <p>
        Write in the chat what you have in mind, the way you&apos;d tell a
        colleague. Full sentences, no need for keywords, and rough is fine.
        Two examples:
      </p>
      <p>
        <em>
          “I need a cover letter for a developer internship, one page at
          most.”
        </em>
      </p>
      <p>
        <em>
          “I want an app where I log my climbing routes, with photos and stats
          on how often I&apos;ve managed each grade.”
        </em>
      </p>
      <p>
        If you already know which AI the prompt is for, say so right away, for
        example “for ChatGPT” or “for an image tool”. If you don&apos;t, Finn
        writes the prompt so that it works in any AI.
      </p>

      <h2>3. Answer the one question</h2>
      <p>
        Instead of starting to write straight away, Finn asks you <strong>one bundled
        question</strong>, only about what matters for your task: for a text, for
        example, who it&apos;s for, what tone and how long; for an app, which pages
        it has and what gets stored. That&apos;s exactly the check an AI skips when
        you type a quick prompt, and it&apos;s why you need fewer rounds of
        corrections afterwards.
      </p>
      <p>
        Answer in one message. Anything you don&apos;t know you can leave open:
        Finn then puts in a clearly marked gap like <code>[your value]</code>{" "}
        instead of making something up.
      </p>

      <h2>4. Take the prompt with you</h2>
      <p>
        Then the finished prompt arrives in a code block. One click on{" "}
        <strong>Copy prompt</strong>, and it&apos;s ready for the AI of your choice.
        If something isn&apos;t right, just say so in the chat: you get the complete
        revised prompt back, not just the changed part.
      </p>

      <h2>What comes next?</h2>
      <p>
        For a single prompt, a normal chat is all you need. Once you work on the
        same thing for longer, a <Link href="/docs/projects">project</Link> is
        worth it: there PromptPrinter remembers your context, so you don&apos;t
        have to repeat it in every new chat.
      </p>
    </HelpArticle>
  );
}
