import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Byline } from "@/features/marketing/components/byline";
import { DocsPage } from "@/features/marketing/components/docs/docs-page";
import { articleJsonLd } from "@/features/marketing/lib/article-schema";
import { DOCS_PATH } from "@/features/marketing/lib/docs-area";
import {
  DOCS_ORDER,
  docPublished,
  docBySlug,
  docHref,
  docNeighbours,
  docStep,
  type DocArticle,
} from "@/shared/lib/docs-nav";
import { siteUrl } from "@/shared/lib/site-url";
import { Rise } from "@/shared/motion/rise";
import { JsonLd } from "@/shared/ui/json-ld";

// The frame of a help article: header with step and byline, the text and the way to the next article. The sidebar comes from the
// layout (DocsArea), the running text shares its look with the prompting guide (.guide-prose in globals.css). The help is a reading
// path, not a search index: the articles are few enough to scan and each one hands off to the next at the bottom.

/** BreadcrumbList with the hierarchy the sidebar shows, and author and date of the byline as TechArticle. */
function helpJsonLd(article: DocArticle) {
  const base = siteUrl();
  const path = docHref(article.slug);
  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "PromptPrinter", item: base },
        { "@type": "ListItem", position: 2, name: "Docs", item: `${base}${DOCS_PATH}` },
        { "@type": "ListItem", position: 3, name: article.title, item: `${base}${path}` },
      ],
    },
    articleJsonLd({
      type: "TechArticle",
      headline: article.title,
      description: article.summary,
      path,
      published: docPublished(article),
      updated: article.updated,
    }),
  ];
}

function Neighbours({ slug }: { slug: string }) {
  const { prev, next } = docNeighbours(slug);
  return (
    <nav aria-label="More topics" className="mt-14 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
      {prev ? (
        <Link href={docHref(prev.slug)} className="card-surface focus-glow block p-4">
          <span className="flex items-center gap-1.5 text-[12px] text-tertiary">
            <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
            Previous
          </span>
          <span className="mt-1 block text-[14.5px] font-medium text-foreground">{prev.title}</span>
        </Link>
      ) : (
        <span aria-hidden />
      )}
      {next && (
        <Link href={docHref(next.slug)} className="card-surface focus-glow block p-4 text-right">
          <span className="flex items-center justify-end gap-1.5 text-[12px] text-tertiary">
            Next
            <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </span>
          <span className="mt-1 block text-[14.5px] font-medium text-foreground">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

export function HelpArticle({
  slug,
  title,
  intro,
  children,
}: {
  /** The article's entry in docs-nav.ts. */
  slug: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  const article = docBySlug(slug);
  if (!article) throw new Error(`Unknown help article: ${slug}`);
  const [breadcrumbs, schema] = helpJsonLd(article);

  return (
    <DocsPage>
      <JsonLd data={breadcrumbs} />
      <JsonLd data={schema} />
      <Rise>
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-accent-text">
          Step {docStep(slug)} of {DOCS_ORDER.length}
        </p>
        <h1 className="text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground md:text-[44px]">
          {title}
        </h1>
        {intro && <p className="mt-5 max-w-2xl text-[18px] leading-[1.65] text-secondary">{intro}</p>}
        <Byline updated={article.updated} className="mt-5" />
      </Rise>

      {/* Code blocks (`pre`) scroll inside themselves: a long command line should not widen the whole page on a phone. The code inside then carries no border of its own, the block has it. */}
      <Rise delay={0.1}>
        <div className="guide-prose mt-10 [&_code]:rounded [&_code]:box-decoration-clone [&_code]:border [&_code]:border-border [&_code]:bg-surface [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.87em] [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border [&_pre]:bg-surface [&_pre]:px-4 [&_pre]:py-3 [&_pre]:leading-[1.6] [&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0">
          {children}
        </div>
      </Rise>

      <Neighbours slug={slug} />
    </DocsPage>
  );
}
