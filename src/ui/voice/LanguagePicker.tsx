import { copy } from "@/copy/en";
import type { SpeechLanguage } from "@/voice/language";
import styles from "./Voice.module.css";

const { language: text } = copy.voice;

export function LanguagePicker({
  onChoose,
}: {
  onChoose: (language: SpeechLanguage) => void;
}) {
  return (
    <div className={styles.picker}>
      <h1 className={styles.pickerTitle}>{text.title}</h1>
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
