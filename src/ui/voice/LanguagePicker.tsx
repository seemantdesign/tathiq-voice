import { copy } from "@/copy/en";
import type { SpeechLanguage } from "@/voice/language";
import styles from "./Voice.module.css";

const { language: text } = copy.voice;

type LanguagePickerProps = {
  // Once the conversation has started, the page already has its h1.
  started: boolean;
  onChoose: (language: SpeechLanguage) => void;
};

export function LanguagePicker({ started, onChoose }: LanguagePickerProps) {
  const Heading = started ? "h2" : "h1";
  return (
    <div className={styles.picker}>
      <Heading className={styles.pickerTitle}>{text.title}</Heading>
      <div className={styles.pickerOptions}>
        {text.options.map((option) => (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            className={styles.pickerOption}
            onClick={() => onChoose(option.value as SpeechLanguage)}
          >
            {option.label}
            {"hint" in option && (
              <span className={styles.pickerHint} lang="en">
                {option.hint}
              </span>
            )}
          </button>
        ))}
      </div>
      <p className={styles.pickerNote}>{text.note}</p>
      <p className={styles.pickerNote}>{text.speechNote}</p>
    </div>
  );
}
