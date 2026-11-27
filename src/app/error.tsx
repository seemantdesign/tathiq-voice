"use client";

import { copy } from "@/copy/en";
import {
  ErrorScreen,
  primaryButtonClass,
  SecondaryLink,
} from "@/ui/error/ErrorScreen";

const { errors } = copy;

// Anything a page didn't handle itself. The server has already logged it, and answers
// are saved as they're given, so trying again is safe.
export default function PageError({ reset }: { reset: () => void }) {
  return (
    <ErrorScreen
      eyebrow={errors.failed.eyebrow}
      heading={errors.failed.heading}
      text={errors.failed.text}
      actions={
        <>
          <button type="button" className={primaryButtonClass} onClick={reset}>
            {errors.failed.retry}
          </button>
          <SecondaryLink href={errors.home.href}>
            {errors.home.label}
          </SecondaryLink>
        </>
      }
    />
  );
}
