"use client";

import { copy } from "@/copy/en";
import type { DemoStatus } from "./use-demo";
import styles from "./OfflineBanner.module.css";

const { demo } = copy.chat;

export function DemoBanner({
  status,
  onStop,
}: {
  status: DemoStatus;
  onStop: () => void;
}) {
  if (status === "off") return null;
  return (
    <div className={styles.banner} role="status">
      {status === "running" ? (
        <>
          {demo.running}{" "}
          <button type="button" onClick={onStop}>
            {demo.stop}
          </button>
        </>
      ) : status === "finished" ? (
        demo.finished
      ) : status === "stopped" ? (
        demo.stopped
      ) : (
        demo.needsFresh
      )}
    </div>
  );
}
