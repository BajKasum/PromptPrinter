import type { Metadata } from "next";
import { LegalShell } from "@/features/marketing/components/legal-shell";
import { LEGAL } from "@/shared/lib/legal";
import { pageMetadata } from "@/shared/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Terms of service",
  description: "The general terms and conditions (terms of use) for PromptPrinter.",
  path: "/terms",
});

export default function AgbPage() {
  return (
    <LegalShell
      badge="Legal"
      title="Terms of service"
      intro="The terms for using PromptPrinter, kept short and in plain language."
      updated={LEGAL.lastUpdated}
    >
      <h2>1. Scope and provider</h2>
      <p>
        These terms of service (the “terms”) govern the use of the PromptPrinter service (the
        “service”), provided by {LEGAL.operator}, {LEGAL.postalCity}, {LEGAL.country}. By signing up
        for or using the service, you accept these terms. You will find the provider&apos;s full
        details in the <a href="/legal-notice">legal notice</a>.
      </p>

      <h2>2. Description of the service</h2>
      <p>
        The service offers an AI-powered chat with Finn that helps you phrase, structure and refine
        prompts for any AI application (such as Claude, ChatGPT or Gemini). It also offers projects
        as workspaces with their own context, file attachments, a project memory that analyses your
        project files and, if you wish, a public GitHub repository, and the saving of finished
        prompts.
      </p>
      <p>
        The service is in a <strong>beta phase</strong>. Its features, limits and availability may
        change, and individual features may be added or removed.
      </p>

      <h2>3. Registration and account</h2>
      <p>
        You need an account to use the service. You must be at least 16 years old or have the
        consent of your legal guardian. You give truthful information when you sign up and keep your
        login details secret. You are responsible for anything done through your account. If you
        suspect that someone is using your account without authorisation, please let us know
        immediately.
      </p>

      <h2>4. Your content</h2>
      <p>
        What you enter or upload remains yours. You only grant us the right to store, process and
        display this content to the extent necessary to run the service for you. This includes
        passing it to the model providers we use, without which no answer could be generated at all;
        see the <a href="/privacy">privacy policy</a>.
      </p>
      <p>
        You confirm that you hold the necessary rights to what you enter or upload and that it does
        not infringe any third-party rights. We do not use your content to train models.
      </p>

      <h2>5. Use of the results</h2>
      <p>
        You may freely use the content you receive through the service for your own purposes. You
        alone are responsible for how you use it, in particular for checking that it is lawful,
        accurate and suitable for your specific use case.
      </p>

      <h2>6. AI-generated content: no guarantee</h2>
      <p>
        The results are generated automatically by AI models and may contain{" "}
        <strong>errors, inaccuracies or unsuitable content</strong>. They are a working aid, not
        professional, legal or any other kind of advice. We give no guarantee that the results are
        accurate, complete or fit for a particular purpose. You must check them yourself before you
        use them.
      </p>
      <p>
        The same input can lead to different results. There is no entitlement to any particular
        result.
      </p>

      <h2>7. Users&apos; obligations</h2>
      <p>You agree not to misuse the service. In particular, you will not</p>
      <ul>
        <li>enter unlawful, infringing or offensive content;</li>
        <li>circumvent technical protection or limiting measures (such as rate limits);</li>
        <li>use the service in an automated way on a scale that impairs its operation;</li>
        <li>access accounts, data or systems that do not belong to you;</li>
        <li>use the service to build a competing product or to train models;</li>
        <li>infringe the rights of third parties or break applicable law.</li>
      </ul>
      <p>
        Details of which content and which uses are not allowed, and what happens in the event of a
        breach, are set out in the <a href="/acceptable-use">acceptable use policy</a>. It forms
        part of these terms.
      </p>

      <h2>8. Usage limits</h2>
      <p>
        The service has quantity limits, for example on chat replies and on the number of projects,
        as well as hourly protection against abuse. These limits keep the service affordable and
        stable. The values that currently apply are documented in the{" "}
        <a href="/docs/plans-and-limits">help</a> and may be adjusted; they are not used to
        disadvantage individual users.
      </p>

      <h2>9. Your own API keys</h2>
      <p>
        You can add your own access to a model provider. Your requests then run through your account
        with that provider, and the message limit does not apply.
      </p>
      <p>
        In this case, <strong>your provider&apos;s terms and prices also apply</strong>, and you
        bear any costs incurred there yourself. We have no influence over this and no access to it.
        Stored keys are encrypted; you are responsible for revoking them with your provider when you
        remove them here.
      </p>

      <h2>10. Third-party services</h2>
      <p>
        The service relies on third parties, in particular on model providers to generate the
        answers, on Supabase for accounts, database and file storage, on sign-in through Google or
        GitHub, and on the hosting provider. Who they are in detail and what data reaches them is
        set out in the <a href="/privacy">privacy policy</a>. We accept no responsibility for
        services we do not control.
      </p>

      <h2>11. Availability</h2>
      <p>
        We aim for the highest possible availability but do not owe uninterrupted operation.
        Maintenance, outages or changes may lead to temporary restrictions. The service is run as a
        solo project; there is no guaranteed response time and no on-call support.
      </p>

      <h2>12. Intellectual property</h2>
      <p>
        The service itself, including its software, design, brand and mascot, belongs to the
        provider and is protected by law. These terms do not give you any rights to it, apart from
        the right to use the service as intended. Your own content is not affected by this; see
        section 4.
      </p>

      <h2>13. Liability</h2>
      <p>
        We are liable for damage only in cases of intent or gross negligence and for breaches of
        material contractual obligations. Otherwise, liability is excluded (to the extent permitted
        by law). We are not liable for indirect or consequential damage or for loss of data, so keep
        your own copy of important content as well. Liability that cannot be limited by law remains
        unaffected.
      </p>

      <h2>14. Suspension and termination</h2>
      <p>
        You can delete your account at any time in the settings. We may suspend or delete accounts
        in the event of breaches of these terms or to protect the service, with prior notice where
        appropriate. After deletion, your content can no longer be accessed. You will find
        information on data deletion in our <a href="/privacy">privacy policy</a>. Provisions that
        by their nature are meant to continue, such as those on intellectual property and
        liability, remain in force.
      </p>

      <h2>15. Changes to these terms</h2>
      <p>
        We may amend these terms, for example when the features or the legal situation change. We
        will inform you of material changes in an appropriate way. The current version is always
        available on this page. If you continue to use the service after the changes take effect,
        this counts as your agreement.
      </p>

      <h2>16. Applicable law and place of jurisdiction</h2>
      <p>
        Swiss law applies, excluding its conflict-of-law rules. To the extent permitted by law, the
        place of jurisdiction is {LEGAL.jurisdiction}. Mandatory consumer protection provisions of
        your country of residence remain unaffected.
      </p>

      <h2>17. Contact</h2>
      <p>
        If you have questions about these terms, you can reach us at{" "}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> or via the{" "}
        <a href="/contact">contact page</a>.
      </p>
    </LegalShell>
  );
}
