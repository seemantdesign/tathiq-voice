"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { requestCode, submitCode } from "@/app/r/[token]/actions";
import { copy } from "@/copy/en";
import type { LinkStatus } from "@/server/resume/links";
import { ChatButton } from "@/ui/chat/ChatButton";
import { Logo } from "@/ui/components/Logo";
import styles from "./ResumeLink.module.css";

const { page } = copy.resume;

type ResumeLinkProps = {
  token: string;
  status: Exclude<LinkStatus, { kind: "same-browser" }>;
};

const MESSAGE: Record<string, string> = {
  wrong: page.wrong,
  expired: page.expiredCode,
  locked: page.locked,
  failed: page.sendFailed,
  "too-many": page.tooMany,
  disabled: page.disabled,
  unusable: page.replaced,
  sent: page.sentNew,
};

export function ResumeLink({ token, status }: ResumeLinkProps) {
  return (
    <main className={styles.page}>
      <a href={copy.logo.homeHref} aria-label={copy.logo.homeLabel}>
        <Logo size="header" />
      </a>
      <div className={styles.card}>
        {status.kind === "needs-code" ? (
          <CodeForm
            token={token}
            masked={status.masked}
            replacesOther={status.replacesOther}
          />
        ) : (
          <>
            <h1 className={styles.title}>{page.title}</h1>
            <p className={styles.text}>{page[status.kind]}</p>
            <a className={styles.link} href={copy.cta.href}>
              {page.startNew}
            </a>
          </>
        )}
      </div>
    </main>
  );
}

type CodeFormProps = { token: string; masked: string; replacesOther: boolean };

function CodeForm({ token, masked, replacesOther }: CodeFormProps) {
  const inputId = useId();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(page.sending);
  const requested = useRef(false);

  // The first code is sent when the page opens in a browser, not when an email app
  // previews the link, as those don't run scripts.
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void requestCode(token).then((result) =>
      setMessage(
        result === "sent" ? null : (MESSAGE[result] ?? page.sendFailed),
      ),
    );
  }, [token]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await submitCode(token, code);
    if (result === "right") {
      window.location.assign(copy.cta.href);
      return;
    }
    setBusy(false);
    setMessage(MESSAGE[result] ?? page.sendFailed);
  };

  const sendNew = async () => {
    setBusy(true);
    const result = await requestCode(token);
    setBusy(false);
    setMessage(MESSAGE[result] ?? page.sendFailed);
  };

  return (
    <form onSubmit={submit}>
      <h1 className={styles.title}>{page.title}</h1>
      {replacesOther && <p className={styles.text}>{page.replacesOther}</p>}
      <label className={styles.text} htmlFor={inputId}>
        {page.code(masked)}
      </label>
      <input
        id={inputId}
        className={styles.input}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
      />
      {/* Always present, so screen readers announce each new message. */}
      <p className={styles.message} role="status">
        {message}
      </p>
      <div className={styles.actions}>
        <ChatButton type="submit" disabled={busy || code.length !== 6}>
          {page.continue}
        </ChatButton>
        <ChatButton variant="text" disabled={busy} onClick={sendNew}>
          {page.sendNew}
        </ChatButton>
      </div>
    </form>
  );
}
