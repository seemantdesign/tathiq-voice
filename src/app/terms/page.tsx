import type { Metadata } from "next";
import { termsCopy } from "@/copy/terms";
import { PolicyPage } from "@/ui/policy/PolicyPage";

export const metadata: Metadata = { title: termsCopy.meta.title };

export default function TermsPage() {
  return <PolicyPage document={termsCopy} />;
}
