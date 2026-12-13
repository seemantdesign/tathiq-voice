"use client";

import { useEffect, useState } from "react";
import { copy } from "@/copy/en";
import { SPEECH_LANGUAGES, type SpeechLanguage } from "@/voice/language";
import styles from "./Voice.module.css";

const { language: text } = copy.voice;
const REMEMBERED_KEY = "tathiq-language";
// Hindi is shown as coming soon: speech is still read as English, so it can't be chosen,
// and a Hindi choice remembered from before is asked again.
const AVAILABLE = SPEECH_LANGUAGES.filter(
  (language) => !text.options.some((option) => option.value === language && "soon" in option),
);

// The language chosen last time, kept only in this browser. A convenience: if storage
// is blocked, the full choice simply shows again.
function remembered(): SpeechLanguage | null {
  try {
    const value = localStorage.getItem(REMEMBERED_KEY);
    return AVAILABLE.find((language) => language === value) ?? null;
  } catch {
    return null;
  }
}

export function rememberLanguage(language: SpeechLanguage) {
  try {
    localStorage.setItem(REMEMBERED_KEY, language);
  } catch {
    // Nothing to do: the choice is asked again next time.
  }
}

type LanguagePickerProps = {
  // Once the conversation has started, the page already has its h1.
  started: boolean;
  onChoose: (language: SpeechLanguage) => void;
};

// The first time, both languages. After that, one tap to start in the language chosen
// last (a tap is still needed, as browsers only allow sound after one), with a way to
// change it before starting.
export function LanguagePicker({ started, onChoose }: LanguagePickerProps) {
  const Heading = started ? "h2" : "h1";
  const [last, setLast] = useState<SpeechLanguage | null>(null);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    const value = remembered();
    queueMicrotask(() => setLast(value));
  }, []);

  const choose = (language: SpeechLanguage) => {
    rememberLanguage(language);
    onChoose(language);
  };
  const lastOption = text.options.find(({ value }) => value === last);

  if (lastOption && !changing) {
    return (
      <div className={styles.picker}>
        <Heading className={styles.pickerTitle}>{text.readyTitle}</Heading>
        <button
          type="button"
          className={styles.pickerOption}
          onClick={() => choose(lastOption.value as SpeechLanguage)}
        >
          {text.startIn(lastOption.label)}
        </button>
        <button
          type="button"
          className={styles.pickerChange}
          onClick={() => setChanging(true)}
        >
          {text.change}
        </button>
        <p className={styles.pickerNote}>{text.note}</p>
      </div>
    );
  }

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
            disabled={"soon" in option}
            onClick={() => choose(option.value as SpeechLanguage)}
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
