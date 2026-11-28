import type { Ref } from "react";
import { copy } from "@/copy/en";
import {
  KeyboardIcon,
  MicIcon,
  MicOffIcon,
  TranscriptIcon,
} from "@/ui/chat/Icons";
import styles from "./Voice.module.css";

const { bar } = copy.voice;

type VoiceBarProps = {
  // The mic button, which takes focus whenever voice starts.
  micRef: Ref<HTMLButtonElement>;
  muted: boolean;
  transcript: boolean;
  onKeyboard: () => void;
  onMute: () => void;
  onTranscript: () => void;
};

// Three buttons and no Send: a pause ends each turn. The keyboard is the way out.
export function VoiceBar({
  micRef,
  muted,
  transcript,
  onKeyboard,
  onMute,
  onTranscript,
}: VoiceBarProps) {
  return (
    <div className={styles.bar}>
      <button
        type="button"
        className={styles.barButton}
        aria-label={bar.keyboard}
        title={bar.keyboard}
        onClick={onKeyboard}
      >
        <KeyboardIcon />
      </button>
      <button
        ref={micRef}
        type="button"
        className={styles.micButton}
        data-muted={muted}
        aria-label={muted ? bar.unmute : bar.mute}
        title={muted ? bar.unmute : bar.mute}
        onClick={onMute}
      >
        {muted ? <MicOffIcon /> : <MicIcon />}
      </button>
      <button
        type="button"
        className={styles.barButton}
        aria-label={bar.transcript}
        aria-pressed={transcript}
        title={bar.transcript}
        onClick={onTranscript}
      >
        <TranscriptIcon />
      </button>
    </div>
  );
}
