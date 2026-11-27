import type { Metadata } from "next";
import { copy } from "@/copy/en";
import { Button } from "@/ui/components/Button";
import { ErrorScreen, SecondaryLink } from "@/ui/error/ErrorScreen";

const { errors } = copy;

export const metadata: Metadata = { title: errors.notFound.title };

export default function NotFound() {
  const { notFound, home } = errors;
  return (
    <ErrorScreen
      eyebrow={notFound.eyebrow}
      heading={notFound.heading}
      text={notFound.text}
      actions={
        <>
          <Button href={home.href} size="lg">
            {home.label}
          </Button>
          <SecondaryLink href={notFound.continue.href}>
            {notFound.continue.label}
          </SecondaryLink>
        </>
      }
    />
  );
}
