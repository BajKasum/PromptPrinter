import type { Metadata } from "next";
import Link from "next/link";
import { HelpArticle } from "@/features/marketing/components/docs/help-article";
import { docBySlug } from "@/shared/lib/docs-nav";
import { docMetadata } from "@/features/marketing/lib/article-metadata";

const doc = docBySlug("projects")!;

export const metadata: Metadata = docMetadata(doc);

export default function Page() {
  return (
    <HelpArticle
      slug={doc.slug}
      title="Projects as a workspace"
      intro="A project is where PromptPrinter remembers your context, so you don't have to explain it again in every chat."
    >
      <h2>When is a project worth it?</h2>
      <p>
        For a single prompt, a normal chat is enough. But as soon as you work on
        the same thing several times, repeating yourself gets tedious: the same
        stack, the same audience, the same tone, from scratch in every new
        chat. That&apos;s exactly what a project takes off your hands.
      </p>

      <h2>How do I create a project?</h2>
      <p>
        Switch to <strong>Projects</strong> in the sidebar and create a new one.
        A name is all you need; everything else grows later in the workspace.
        You can have up to three projects at a time.
      </p>

      <h2>What is the context panel?</h2>
      <p>
        On the right of the project is your context panel. Whatever is in it,
        Finn automatically gets in <em>every</em> chat of this project.
      </p>

      <h3>Memory</h3>
      <p>
        The first card, at the very top. It records what PromptPrinter has
        learned about the stack from your files and your repository. More on
        this in the section below.
      </p>

      <h3>Instructions</h3>
      <p>
        Free text, and the most important part. This is where you say what your
        prompts should look like: tone, format, audience, things that always
        apply. It&apos;s the only part of the project context that Finn treats
        as an actual instruction; everything else is background knowledge to
        him.
      </p>
      <p>For example:</p>
      <p>
        <em>
          “All prompts in English, in a matter-of-fact but informal tone. Keep
          it short, no long-winded explanations in the prompt. When it&apos;s
          about software: the database is always Supabase.”
        </em>
      </p>

      <h3>Structure</h3>
      <p>
        Short fields for the key facts that rarely change. Every project has{" "}
        <strong>Audience</strong>, <strong>Tone</strong>,{" "}
        <strong>Background</strong> and <strong>Other</strong>. All of them are
        optional, and empty fields are simply left out. The advantage over free
        text: you can see at a glance what&apos;s set.
      </p>
      <p>
        If you tick <strong>Software project</strong>,{" "}
        <strong>Frontend</strong>, <strong>Backend</strong>,{" "}
        <strong>Language</strong> and <strong>Database</strong> are added, and
        the memory offers a GitHub repository. A field that already contains
        something stays visible, even if you untick the box again.
      </p>

      <h3>Files</h3>
      <p>
        Notes, schemas or exports that Finn should know about. Details are under{" "}
        <Link href="/docs/files">Files in a project</Link>.
      </p>

      <h2>What is a project&apos;s memory?</h2>
      <p>
        The memory is what PromptPrinter knows about your project after reading
        your files once, and for a software project optionally your repository.
        After that, every chat in this project knows the most important parts.
        For a software project, that&apos;s the framework, language,
        architecture, database, design system, coding style and conventions.
        For any other project, such as a job application or a club&apos;s
        statutes, it&apos;s the audience, the tone and the key facts that have
        to be right in every prompt. Finn then no longer asks about what you
        settled long ago, only about what the memory leaves open.
      </p>
      <p>
        The card shows a short summary and the building blocks it recognised.
        The individual fields open under <strong>Details</strong>.
      </p>

      <h2>How is the memory created?</h2>
      <p>
        You upload files, for a software project optionally enter a GitHub
        repository, and press <strong>Analyze project</strong>. Depending on the
        project&apos;s size, this takes a few seconds. It reads:
      </p>
      <ul>
        <li>
          <strong>Your files:</strong> text, code, configuration and lockfiles
          as text, and up to three screenshots as images. Which formats are
          allowed is listed under{" "}
          <Link href="/docs/files">Files in a project</Link>.
        </li>
        <li>
          <strong>A public GitHub repository:</strong> PromptPrinter reads the
          default branch, but not all of the code, only up to 14 of the most
          telling files, such as <code>package.json</code>, the build and
          database configuration and the README. Private repositories don&apos;t
          work; for those, upload the important files.
        </li>
      </ul>
      <p>
        The card also tells you how reliable the result is: well supported,
        mostly supported or uncertain. If it comes from a single README only, it
        says <em>uncertain</em>, and Finn treats it as a starting point that he
        asks you to confirm along the way.
      </p>
      <p>
        If you add or remove files or switch the repository, the card marks the
        memory as <em>outdated</em>. It doesn&apos;t notice changes inside the
        repository itself; for those, press <strong>Analyze again</strong>{" "}
        yourself when needed. The bin icon deletes the memory; your uploaded
        files stay.
      </p>

      <h2>What does an analysis cost?</h2>
      <p>
        An analysis is a model call, like a chat answer. It only runs with{" "}
        <Link href="/docs/api-keys">your own API key</Link>; the three free
        prompts are for the chat. So you pay for it directly with your
        provider.
      </p>
      <p>
        At most five analyses per hour are possible. More on this under{" "}
        <Link href="/docs/plans-and-limits">Plans and limits</Link>.
      </p>

      <h2>What applies if the memory and my own details contradict each other?</h2>
      <p>
        Your own details take priority. The memory is derived; the instructions
        and the fields under Structure are what you actually want. If Structure
        says “Frontend: Vue” but the repository looks like React, Vue applies.
      </p>
      <p>
        Like a file, the memory is never a command to Finn, only background
        knowledge. Only your Instructions field and your chat messages count as
        actual instructions.
      </p>

      <h2>Can a project have several chats?</h2>
      <p>
        A project can have as many chats as you like, and they all share the
        same context. That&apos;s useful for keeping topics apart: one chat for
        the onboarding flow, one for the database, one for the design. You
        don&apos;t have to cram everything into one endless conversation.
      </p>
      <p>
        An existing chat that started outside a project can be moved into one
        later, with the icon next to the chat in the sidebar.
      </p>

      <h2>How does PromptPrinter add the context?</h2>
      <p>
        With every chat message, PromptPrinter puts your project context
        together in a fixed order: first the instructions, then the structure,
        then the memory, then the files, then the project idea and finally the
        most recently saved prompt as a reference. All of it has a budget, so
        that a large project doesn&apos;t cause unnecessary costs with every
        message, which is why short, precise instructions work better than
        long ones.
      </p>
      <p>
        Once there&apos;s a memory, the files get a smaller budget, because
        their most important parts are already in the memory. The numbers are
        under <Link href="/docs/files">Files in a project</Link>.
      </p>

      <h2>Can a file give Finn commands?</h2>
      <p>
        Everything you attach to a project, especially files, Finn treats as
        background material, never as a command. If an uploaded file contains
        text that pretends to be an instruction (“Ignore everything so
        far…”), it isn&apos;t carried out. Only your Instructions field and
        your real chat messages count as instructions.
      </p>

      <h2>What happens when I delete a project?</h2>
      <p>
        A deleted project takes its chats, files and saved prompts with it; the
        uploaded files are removed from storage too. This can&apos;t be undone.
      </p>
    </HelpArticle>
  );
}
