"use client";

import { copy } from "@/copy/en";
import type { ChatProblem } from "./use-chat";
import styles from "./OfflineBanner.module.css";

const { problems } = copy.chat;

const MESSAGE: Record<ChatProblem, string> = {
  conflict: problems.conflict,
  limit: problems.limit,
  gone: problems.gone,
  "cookies-blocked": problems.cookiesBlocked,
  "not-saved": problems.notSaved,
  "nothing-saved": problems.nothingSaved,
  "check-failed": problems.checkFailed,
};
// These can only be fixed by loading the page again.
const RELOAD: ChatProblem[] = ["conflict", "gone", "check-failed"];

type ProblemBannerProps = { problem: ChatProblem; onDismiss: () => void };

export function ProblemBanner({ problem, onDismiss }: ProblemBannerProps) {
  return (
    <div className={styles.banner} role="alert">
      {MESSAGE[problem]}{" "}
      {RELOAD.includes(problem) ? (
        <button type="button" onClick={() => location.reload()}>
          {problems.reload}
        </button>
      ) : (
        <button type="button" onClick={onDismiss}>
          {problems.dismiss}
        </button>
      )}
    </div>
  );
}
