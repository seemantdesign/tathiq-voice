import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { copy } from "@/copy/en";
import { linkStatus } from "@/server/resume/links";
import { ResumeLink } from "@/ui/resume/ResumeLink";

export const metadata: Metadata = { title: copy.resume.page.title };

async function Link({ params }: { params: Promise<{ token: string }> }) {
  // A link belongs to one person and is checked fresh every time.
  await connection();
  const { token } = await params;
  const status = await linkStatus(token);
  if (status.kind === "same-browser") redirect("/start");
  return <ResumeLink token={token} status={status} />;
}

export default function ResumeLinkPage(props: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Link {...props} />
    </Suspense>
  );
}
