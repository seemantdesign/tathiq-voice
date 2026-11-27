"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { deletionDate } from "@/app/start/review-actions";
import { copy } from "@/copy/en";
import { buildDocument, documentText, formatIsoDate } from "@/flow/document";
import { dateInIndia } from "@/flow/review";
import type { FlowState, GroupBy } from "@/flow/types";
import { ChatButton } from "@/ui/chat/ChatButton";
import buttonStyles from "@/ui/chat/ChatButton.module.css";
import { FeedbackLink } from "@/ui/chat/FeedbackLink";
import { BackIcon, DownloadIcon } from "@/ui/chat/Icons";
import { DocumentCard } from "./DocumentCard";
import { StatusToast, TOAST_MS, type Toast } from "./StatusToast";
import styles from "./Declaration.module.css";
import reviewStyles from "./Review.module.css";

const { declaration } = copy;
const { feedback } = copy.chat;
const PDF_PATH = "/start/declaration-pdf";

type DeclarationScreenProps = {
  state: FlowState;
  onGroupBy: (groupBy: GroupBy) => Promise<boolean>;
  onBack: () => void;
  onEmailLink: () => void;
  onDelete: () => void;
};

const noSubscribe = () => () => {};

export function DeclarationScreen({
  state,
  onGroupBy,
  onBack,
  onEmailLink,
  onDelete,
}: DeclarationScreenProps) {
  const document = buildDocument(state);
  const [toast, setToast] = useState<Toast | null>(null);
  const [deletesOn, setDeletesOn] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  // The PDF is made from what's saved, so it waits for a new grouping to save.
  const [regrouping, setRegrouping] = useState(false);
  // The print copy goes straight into <body>, outside the app's scrolling layout.
  const inBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    void deletionDate().then((iso) => {
      if (iso) setDeletesOn(formatIsoDate(dateInIndia(new Date(iso))));
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!document) return null;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(documentText(state));
      setToast({ text: declaration.copied });
    } catch {
      setToast({ text: declaration.copyFailed });
    }
  };

  // Made on the server from the same saved lines as this page.
  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const response = await fetch(PDF_PATH);
      if (!response.ok) throw new Error(`PDF returned ${response.status}`);
      const url = URL.createObjectURL(await response.blob());
      const link = window.document.createElement("a");
      link.href = url;
      link.download = declaration.pdfFileName(document.isoDate);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setToast({ text: declaration.pdfFailed });
    } finally {
      setDownloading(false);
    }
  };

  const groupButton = (groupBy: GroupBy, label: string) => (
    <button
      type="button"
      aria-pressed={state.groupBy === groupBy}
      onClick={async () => {
        if (state.groupBy === groupBy || regrouping) return;
        setRegrouping(true);
        await onGroupBy(groupBy);
        setRegrouping(false);
      }}
    >
      {label}
    </button>
  );

  return (
    <div className={reviewStyles.scroll}>
      <main className={reviewStyles.page}>
        <button type="button" className={reviewStyles.back} onClick={onBack}>
          <BackIcon />
          {declaration.back}
        </button>
        <div className={styles.head}>
          <div>
            <h1 className={reviewStyles.title}>{declaration.title}</h1>
            <p className={styles.lede}>{declaration.lede}</p>
          </div>
          <div className={styles.actions}>
            <ChatButton
              className={styles.primary}
              disabled={downloading || regrouping}
              onClick={() => void downloadPdf()}
            >
              <DownloadIcon />
              {declaration.pdf}
            </ChatButton>
            <ChatButton variant="ghost" onClick={() => window.print()}>
              {declaration.print}
            </ChatButton>
            <ChatButton variant="ghost" onClick={() => void copyText()}>
              {declaration.copy}
            </ChatButton>
            <ChatButton variant="ghost" onClick={onEmailLink}>
              {declaration.email}
            </ChatButton>
          </div>
        </div>

        <div className={styles.groupBy}>
          <span id="group-by">{declaration.groupBy}</span>
          <div
            className={styles.segments}
            role="group"
            aria-labelledby="group-by"
          >
            {groupButton("period", declaration.byPeriod)}
            {groupButton("type", declaration.byType)}
          </div>
          {state.groupBy === "type" && <p>{declaration.typeNote}</p>}
        </div>

        <DocumentCard document={document} />

        <section className={styles.tips}>
          <h2>{declaration.tipsTitle}</h2>
          <ol>
            {declaration.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ol>
        </section>

        <p className={styles.keep}>
          {feedback.ask}{" "}
          <FeedbackLink
            className={`${buttonStyles.button} ${buttonStyles.ghost}`}
          >
            {feedback.askLink}
          </FeedbackLink>
        </p>

        <p className={styles.keep}>
          {deletesOn && declaration.keep(deletesOn)}{" "}
          <ChatButton variant="danger" onClick={onDelete}>
            {declaration.deleteNow}
          </ChatButton>
        </p>
      </main>
      <StatusToast toast={toast} />
      {inBrowser &&
        createPortal(
          <div className={styles.printOnly} data-print>
            <DocumentCard document={document} />
          </div>,
          window.document.body,
        )}
    </div>
  );
}
