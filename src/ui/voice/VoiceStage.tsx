"use client";

import type { ReactNode } from "react";
import { copy } from "@/copy/en";
import type { Chip } from "@/flow/types";
import { ChatButton } from "@/ui/chat/ChatButton";
import { HeadphonesHint } from "./HeadphonesHint";
import { LanguagePicker } from "./LanguagePicker";
import { Orb } from "./Orb";
import type { useVoice } from "./use-voice";
import { VoiceBar } from "./VoiceBar";
import styles from "./Voice.module.css";

type Voice = ReturnType<typeof useVoice>;

type VoiceStageProps = {
  voice: Voice;
  // The same thread and composer as the text chat: one conversation, three views.
  thread: ReactNode;
  composer: ReactNode;
  chips: Chip[];
  showPolicyLink: boolean;
  // The Review button, when the latest message offers it.
  review: { onReview: () => void; onAddPerson: () => void } | null;
  onChip: (chip: Chip) => void;
};

const view = (voice: Voice) =>
  voice.mode === "text"
    ? "text"
    : voice.transcript && voice.language
      ? "voice-transcript"
      : "voice";

export function VoiceStage({
  voice,
  thread,
  composer,
  chips,
  showPolicyLink,
  review,
  onChip,
}: VoiceStageProps) {
  const current = view(voice);
  const inVoice = current !== "text";
  const chosen = voice.language !== null;
  const answers = chosen && voice.phase !== "thinking";

  return (
    <div className={styles.stage} data-view={current}>
      <section
        className={styles.orbArea}
        aria-label={copy.voice.region}
        inert={!inVoice}
      >
        {inVoice && chosen && <HeadphonesHint />}
        <Orb
          phase={voice.phase}
          small={current === "voice-transcript"}
          muted={voice.muted}
        />
        {!chosen ? (
          <LanguagePicker onChoose={voice.chooseLanguage} />
        ) : (
          inVoice && (
            <div className={styles.say}>
              <p className={styles.state} role="status">
                {voice.phase !== "choose" && copy.voice.states[voice.phase]}
              </p>
              <p className={styles.caption}>{voice.caption}</p>
              {showPolicyLink && (
                <a
                  href={copy.links.privacy}
                  className={styles.policy}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.chat.consent.policyLink}
                  <span className="sr-only"> {copy.links.opensInNewTab}</span>
                </a>
              )}
              {answers && chips.length > 0 && (
                <div className={styles.pills}>
                  {chips.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      className={styles.pill}
                      onClick={() => onChip(chip)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}
              {answers && review && (
                <div className={styles.pills}>
                  <ChatButton onClick={review.onReview}>
                    {copy.chat.review.button}
                  </ChatButton>
                  <ChatButton variant="ghost" onClick={review.onAddPerson}>
                    {copy.chat.review.addSomeone}
                  </ChatButton>
                </div>
              )}
            </div>
          )
        )}
      </section>
      <div
        className={styles.threadArea}
        inert={current === "voice"}
        aria-hidden={current === "voice"}
      >
        {thread}
      </div>
      <div className={styles.bottom}>
        <div className={styles.bottomVoice} inert={!inVoice || !chosen}>
          {chosen && (
            <VoiceBar
              muted={voice.muted}
              transcript={voice.transcript}
              onKeyboard={voice.toText}
              onMute={voice.toggleMute}
              onTranscript={voice.toggleTranscript}
            />
          )}
        </div>
        <div className={styles.bottomText} inert={inVoice}>
          {voice.problem && (
            <div className={styles.problem} role="alert">
              <p>{copy.voice.problems[voice.problem]}</p>
              <ChatButton variant="ghost" onClick={voice.toVoice}>
                {copy.voice.problems.retry}
              </ChatButton>
            </div>
          )}
          {composer}
        </div>
      </div>
    </div>
  );
}
