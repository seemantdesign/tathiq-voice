"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/copy/en";
import { composerLocked, dividerTitle, placeholderFor } from "@/flow/engine";
import type { Chip } from "@/flow/types";
import type { SavedSummary } from "@/server/chat/service";
import { ChatHeader } from "./ChatHeader";
import { Composer, type ComposerHandle } from "./Composer";
import { ConfirmDialog } from "./ConfirmDialog";
import { DeclarationPanel } from "./DeclarationPanel";
import { DemoBanner } from "./DemoBanner";
import { useDemo } from "./use-demo";
import { DeclarationScreen } from "@/ui/review/DeclarationScreen";
import { ReviewScreen } from "@/ui/review/ReviewScreen";
import { EmailLinkDialog } from "./EmailLinkDialog";
import { FeedbackPrompt } from "./FeedbackPrompt";
import { useFeedbackPrompt } from "./use-feedback-prompt";
import { OfflineBanner } from "./OfflineBanner";
import { ProblemBanner } from "./ProblemBanner";
import { StartScreen } from "./StartScreen";
import { Thread } from "./Thread";
import { useChat, type ChatProblem } from "./use-chat";
import { WelcomeBack } from "./WelcomeBack";
import {
  useVoice,
  type VoiceInput,
  type VoiceOutput,
} from "@/ui/voice/use-voice";
import { VoiceStage } from "@/ui/voice/VoiceStage";
import styles from "./ChatScreen.module.css";

const { confirm, heading } = copy.chat;

type OpenDialog = "email" | "start-over" | "delete" | null;
const DELETE_PARAM = "delete";
const DEMO_PARAM = "demo";
type View = "chat" | "review" | "declaration";

// The view is in the address, so the back button and a reload both work. Changing it
// keeps this page, so nothing in the conversation is lost.
function showView(view: View) {
  const path = window.location.pathname;
  window.history.pushState(
    null,
    "",
    view === "chat" ? path : `${path}?view=${view}`,
  );
}

type ChatScreenProps = {
  saved: SavedSummary | null;
  // The saved declaration couldn't be looked up, so "nothing saved" isn't known.
  lookupFailed: boolean;
  // Which speech services have keys on the server; otherwise the browser's own.
  voiceInput: VoiceInput;
  voiceOutput: VoiceOutput;
};

export function ChatScreen({
  saved,
  lookupFailed,
  voiceInput,
  voiceOutput,
}: ChatScreenProps) {
  const composerRef = useRef<ComposerHandle>(null);
  const focusComposer = useCallback(() => composerRef.current?.focus(), []);
  const chat = useChat(saved, focusComposer);
  const { state, gate, pending } = chat;
  const [panelOpen, setPanelOpen] = useState(false);
  const params = useSearchParams();
  const asked = params.get("view");
  // The footer's "Delete my data" opens straight to the confirmation. With nothing to
  // delete, or if the check failed, it says so rather than doing nothing.
  const askedToDelete = params.has(DELETE_PARAM);
  // Read once: opening the review changes the address and drops it.
  const [demoRequested] = useState(() => params.has(DEMO_PARAM));
  const [dialog, setDialog] = useState<OpenDialog>(() =>
    saved && askedToDelete ? "delete" : null,
  );
  const [deleteNotice, setDeleteNotice] = useState<ChatProblem | null>(() =>
    !saved && askedToDelete
      ? lookupFailed
        ? "check-failed"
        : "nothing-saved"
      : null,
  );
  const problem = chat.problem ?? deleteNotice;

  useEffect(() => {
    // Kept after a failed check, so Reload asks again.
    if (!params.has(DELETE_PARAM) || lookupFailed) return;
    // Once read, so a reload or the back button doesn't ask again.
    const url = new URL(window.location.href);
    url.searchParams.delete(DELETE_PARAM);
    window.history.replaceState(null, "", url);
  }, [params, lookupFailed]);

  const started =
    Boolean(pending) || state.messages.some(({ kind }) => kind === "user");
  const hasPerson = state.people.length > 0;
  // Review opens once a history is finished, and the declaration once it's created.
  const reviewable = !gate && hasPerson && state.phase === "done";
  const view: View =
    reviewable && asked === "declaration" && state.declaredOn
      ? "declaration"
      : reviewable && (asked === "review" || asked === "declaration")
        ? "review"
        : "chat";

  // Part-way through: started, no declaration yet, and nothing else open.
  const feedbackPrompt = useFeedbackPrompt(
    !gate && started && !state.declaredOn && dialog === null && !demoRequested,
    Boolean(pending),
  );

  // "Review your declaration" and "Add someone else" can be said, too.
  const reviewButtons =
    state.messages.at(-1)?.kind === "review"
      ? [
          { label: copy.chat.review.button, run: () => showView("review") },
          {
            label: copy.chat.review.addSomeone,
            run: () =>
              chat.send({
                text: copy.chat.review.addSomeone,
                action: "add-person",
              }),
          },
        ]
      : [];
  const voice = useVoice({
    input: voiceInput,
    output: voiceOutput,
    messages: state.messages,
    busy: Boolean(pending),
    canListen:
      state.consentVersion === copy.chat.consent.version &&
      !composerLocked(state),
    active: !gate && view === "chat" && dialog === null && !feedbackPrompt.open,
    chips: state.chips,
    buttons: reviewButtons,
    send: chat.send,
  });
  const demo = useDemo({
    requested: demoRequested,
    fresh: !saved && !lookupFailed,
    state,
    view,
    // With sound on, each line waits until Tathiq has finished saying its reply.
    busy: Boolean(pending) || voice.speaking,
    actions: {
      send: chat.send,
      openReview: () => showView("review"),
      openDeclaration: () => showView("declaration"),
      answerDetail: chat.review.answer,
      check: chat.review.check,
      create: chat.review.create,
      showLine: voice.showDemoLine,
    },
  });
  // Without sound the demo types, so it runs in the chat view and needs no mic.
  const { toText } = voice;
  const silentDemo = demo.status === "running" && !demo.sound;
  useEffect(() => {
    if (silentDemo) toText();
  }, [silentDemo, toText]);
  // Typing starts straight away after leaving voice.
  useEffect(() => {
    if (voice.mode === "text") focusComposer();
  }, [voice.mode, focusComposer]);
  const latest = state.messages.at(-1);

  const sendChip = (chip: Chip) =>
    chat.send({ text: chip.label, action: chip.action });
  const openReview = () => showView("review");
  const addPerson = () =>
    chat.send({ text: copy.chat.review.addSomeone, action: "add-person" });

  const closePanel = () => {
    setPanelOpen(false);
    document.querySelector<HTMLElement>("[data-panel-toggle]")?.focus();
  };
  const finishRestart = (worked: boolean) => {
    setDialog(null);
    if (worked) setPanelOpen(false);
  };
  const colourIndexOf = (personId: string) =>
    state.people.findIndex(({ id }) => id === personId);

  return (
    <div className={styles.screen}>
      <OfflineBanner />
      <DemoBanner
        status={demo.status}
        sound={demo.sound}
        onSound={() => {
          // Inside the tap, so the browser lets Tathiq speak.
          voice.startDemo();
          demo.turnOnSound();
        }}
        onStop={demo.stop}
      />
      {problem && (
        <ProblemBanner
          problem={problem}
          onDismiss={() => {
            chat.clearProblem();
            setDeleteNotice(null);
          }}
        />
      )}
      <ChatHeader
        showDeclaration={!gate && hasPerson && view === "chat"}
        showEmail={!gate}
        panelOpen={panelOpen}
        onTogglePanel={() => (panelOpen ? closePanel() : setPanelOpen(true))}
        onEmailLink={() => setDialog("email")}
        onStartOver={() => setDialog("start-over")}
        onDelete={() => setDialog("delete")}
      />
      {view === "review" && (
        <ReviewScreen
          state={state}
          review={chat.review}
          onRemove={chat.panel.remove}
          onRestore={chat.panel.restore}
          onBack={() => showView("chat")}
          onCreated={() => showView("declaration")}
        />
      )}
      {view === "declaration" && (
        <DeclarationScreen
          state={state}
          onGroupBy={chat.review.groupBy}
          onBack={() => showView("review")}
          onEmailLink={() => setDialog("email")}
          onDelete={() => setDialog("delete")}
        />
      )}
      <div
        className={panelOpen ? styles.bodyOpen : styles.body}
        hidden={view !== "chat"}
      >
        <main className={styles.conversation}>
          {gate ? (
            <div className={styles.gate}>
              <WelcomeBack
                saved={gate}
                busy={chat.gateBusy}
                onContinue={chat.continueSaved}
                onStartNew={chat.startNew}
                onDelete={() => setDialog("delete")}
              />
            </div>
          ) : (
            <>
              {started && <h1 className="sr-only">{heading}</h1>}
              <VoiceStage
                voice={voice}
                chips={state.chips}
                started={started}
                showPolicyLink={state.phase === "consent"}
                review={
                  latest?.kind === "review"
                    ? { onReview: openReview, onAddPerson: addPerson }
                    : null
                }
                onChip={sendChip}
                failed={
                  pending && pending.status !== "sending"
                    ? { status: pending.status, onRetry: chat.retry }
                    : null
                }
                thread={
                  <Thread
                    greeting={started ? null : <StartScreen />}
                    messages={state.messages}
                    unsaved={chat.unsaved}
                    chips={state.chips}
                    pending={pending}
                    colourIndexOf={colourIndexOf}
                    titleOf={(message) => dividerTitle(state, message)}
                    onChip={sendChip}
                    onRetry={chat.retry}
                    onEmailLink={() => setDialog("email")}
                    onReview={openReview}
                    onAddPerson={addPerson}
                  />
                }
                composer={
                  <Composer
                    key={chat.restarts}
                    ref={composerRef}
                    placeholder={placeholderFor(state)}
                    busy={Boolean(pending)}
                    locked={composerLocked(state)}
                    onSend={(text) => chat.send({ text })}
                    onDelete={() => setDialog("delete")}
                    onVoice={voice.toVoice}
                  />
                }
              />
            </>
          )}
        </main>
        {!gate && panelOpen && hasPerson && (
          <DeclarationPanel
            state={state}
            disabled={Boolean(pending)}
            onClose={closePanel}
            onEdit={chat.panel.edit}
            onRemove={chat.panel.remove}
            onRestore={chat.panel.restore}
          />
        )}
      </div>
      {dialog === "email" && (
        <EmailLinkDialog
          initialEmail={state.linkSentTo}
          busy={Boolean(pending)}
          onSend={chat.panel.sendLink}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "start-over" && (
        <ConfirmDialog
          title={confirm.startOverTitle}
          text={confirm.startOverText}
          confirmLabel={confirm.startOverConfirm}
          onConfirm={() => chat.startNew().then(finishRestart)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          danger
          title={confirm.deleteTitle}
          text={confirm.deleteText}
          confirmLabel={confirm.deleteConfirm}
          onConfirm={() => chat.deleteData().then(finishRestart)}
          onClose={() => setDialog(null)}
        />
      )}
      {feedbackPrompt.open && dialog === null && (
        <FeedbackPrompt onClose={feedbackPrompt.close} />
      )}
    </div>
  );
}
