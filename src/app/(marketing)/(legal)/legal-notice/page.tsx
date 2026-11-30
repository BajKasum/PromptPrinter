import type { Metadata } from "next";
import { LegalShell } from "@/features/marketing/components/legal-shell";
import { LEGAL } from "@/shared/lib/legal";
import { pageMetadata } from "@/shared/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Legal notice",
  description: "Provider identification and contact details for PromptPrinter.",
  path: "/legal-notice",
});

export default function ImpressumPage() {
  return (
    <LegalShell badge="Legal" title="Legal notice" updated={LEGAL.lastUpdated}>
      <h2>Provider</h2>
      <p>
        <strong>{LEGAL.operator}</strong>
        <br />
        {LEGAL.street}
        <br />
        {LEGAL.postalCity}
        <br />
        {LEGAL.country}
      </p>
      {LEGAL.companyId && (
        <p>
          Commercial register / UID number: <strong>{LEGAL.companyId}</strong>
        </p>
      )}

      <h2>Contact</h2>
      <p>
        Email: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
      </p>

      <h2>Responsible for the content</h2>
      <p>{LEGAL.operator}</p>

      <h2>Liability for content</h2>
      <p>
        The content of this website has been prepared with the greatest possible care. However, no
        guarantee is given that it is accurate, complete or up to date. As a service provider, we
        are responsible for our own content on these pages under the general laws.
      </p>

      <h2>Liability for links</h2>
      <p>
        Our service may contain links to external third-party websites whose content we have no
        influence over. The provider or operator of those pages is always responsible for their
        content. Constant monitoring of the content of linked pages cannot reasonably be expected
        without concrete indications of an infringement of the law.
      </p>

      <h2>Copyright</h2>
      <p>
        The content and works created by the operator on these pages are subject to copyright.
        Contributions from third parties are marked as such. Reproduction, adaptation and any kind
        of use beyond the limits of copyright law require the written consent of the respective
        author.
      </p>

      <h2>Data protection</h2>
      <p>
        You can find information on how we process your personal data in our{" "}
        <a href="/privacy">privacy policy</a>.
      </p>
    </LegalShell>
  );
}
