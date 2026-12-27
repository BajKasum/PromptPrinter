import { DocsArea } from "@/features/marketing/components/docs/docs-area";

// One shell for /docs and /prompt-engineering: the route group leaves the addresses alone and keeps the sidebar standing when a
// reader moves between the guide and the help.
export default function DocsAreaLayout({ children }: { children: React.ReactNode }) {
  return <DocsArea>{children}</DocsArea>;
}
