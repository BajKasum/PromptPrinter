"use client";

import { useState, type ReactNode } from "react";
import { useSelectedLayoutSegments } from "next/navigation";
import { DocsContents } from "@/features/marketing/components/docs/docs-contents";
import { DocsMobileContents } from "@/features/marketing/components/docs/docs-mobile-contents";
import { DocsSidebar } from "@/features/marketing/components/docs/docs-sidebar";
import { docsPlace, docsPlaceHref, docsPlaceTitle } from "@/features/marketing/lib/docs-area";
import { cn } from "@/shared/lib/utils";

// The shell of the docs area (prompting guide and help), rendered by the layout: on a phone the "Contents" bar under the site's
// header, from `lg` the sidebar at the left window edge, to its right the page (DocsPage). It reads the open page from the address.
// Because one layout holds both parts, it stays when switching between them: the sidebar keeps its scroll position and stays
// collapsed without anything being stored.
export function DocsArea({ children }: { children: ReactNode }) {
  const place = docsPlace(useSelectedLayoutSegments());
  const href = docsPlaceHref(place);
  const [open, setOpen] = useState(true);

  return (
    <div className="pt-16 lg:pt-0">
      {/* New element per page: the bar is then closed again, also after "Back" in the browser. */}
      <DocsMobileContents key={href} current={docsPlaceTitle(place)}>
        <DocsContents place={place} />
      </DocsMobileContents>
      <div className="lg:flex">
        <DocsSidebar place={place} open={open} onToggle={() => setOpen((value) => !value)} />
        {/* From 1536 px almost as much space stays free on the right as the sidebar takes on the left: the text then stands centred in the window. */}
        <div className={cn("min-w-0 flex-1", open ? "2xl:pr-72" : "2xl:pr-14")}>{children}</div>
      </div>
    </div>
  );
}
