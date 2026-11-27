import type { Metadata } from "next";
import { privacyCopy } from "@/copy/privacy";
import { PolicyPage } from "@/ui/policy/PolicyPage";

export const metadata: Metadata = { title: privacyCopy.meta.title };

export default function PrivacyPage() {
  return <PolicyPage document={privacyCopy} />;
}
