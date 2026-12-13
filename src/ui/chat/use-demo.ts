"use client";

import { useEffect, useRef, useState } from "react";
import { nextDemoStep, DEMO_LINES, type DemoView } from "@/flow/demo";
import type { Answer, FlowState } from "@/flow/types";
import type { DetailAnswer } from "@/flow/review";
import { sayDemoLine } from "./demo-voice";

// Long enough to read each line before the next one appears.
const PAUSE_MS = 2200;
// The same step coming back means nothing changed, so the demo stops rather than loop.
const MAX_REPEATS = 3;

export type DemoStatus =
  "off" | "running" | "finished" | "stopped" | "needs-fresh";

type DemoActions = {
  send: (answer: Answer) => void;
  openReview: () => void;
  openDeclaration: () => void;
  answerDetail: (id: string, answer: DetailAnswer) => Promise<boolean>;
  check: (personId: string) => Promise<boolean>;
  create: () => Promise<boolean>;
  // Shows the demo person's spoken line, and moves the orb with it.
  showLine: (text: string, level: number) => void;
};

type DemoOptions = {
  // Asked for in the address. It only runs from a fresh start, so it never touches
  // someone's own saved answers.
  requested: boolean;
  fresh: boolean;
  state: FlowState;
  view: DemoView;
  busy: boolean;
  actions: DemoActions;
};

export function useDemo({
  requested,
  fresh,
  state,
  view,
  busy,
  actions,
}: DemoOptions) {
  const [status, setStatus] = useState<DemoStatus>(() =>
    !requested ? "off" : fresh ? "running" : "needs-fresh",
  );
  // Off until the "Turn on sound" tap, as browsers only play sound after one.
  const [sound, setSound] = useState(false);
  // A spoken line is playing and being heard, which takes a few seconds.
  const [saying, setSaying] = useState(false);
  const last = useRef({ key: "", repeats: 0 });
  // The latest actions, so a timer set earlier never calls a stale one.
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    if (status !== "running" || busy || saying) return;
    const step = nextDemoStep(state, view);
    if (step.kind === "finished") {
      queueMicrotask(() => setStatus("finished"));
      return;
    }
    const key = `${JSON.stringify(step)}|${state.messages.length}|${view}`;
    last.current =
      key === last.current.key
        ? { key, repeats: last.current.repeats + 1 }
        : { key, repeats: 0 };
    if (last.current.repeats >= MAX_REPEATS) {
      queueMicrotask(() => setStatus("stopped"));
      return;
    }
    const timer = window.setTimeout(() => {
      const run = latest.current;
      switch (step.kind) {
        case "send": {
          if (!sound) return run.send({ text: DEMO_LINES[step.line] });
          setSaying(true);
          const hints = state.chips.map(({ label }) => label);
          return void sayDemoLine(step.line, hints, run.showLine).then(
            (heard) => {
              setSaying(false);
              run.send({ text: heard });
            },
          );
        }
        case "chip": {
          const chip = state.chips.find(
            ({ label }) => label.toLowerCase() === step.label.toLowerCase(),
          );
          return run.send(
            chip
              ? { text: chip.label, action: chip.action }
              : { text: step.label },
          );
        }
        case "end-period": {
          const chip = state.chips.find(
            ({ action }) => action === "end-period",
          );
          return run.send(
            chip
              ? { text: chip.label, action: chip.action }
              : { text: DEMO_LINES.moveOn },
          );
        }
        case "open-review":
          return run.openReview();
        case "answer-detail":
          return void run.answerDetail(step.id, step.answer);
        case "check":
          return void run.check(step.personId);
        case "create":
          return void run.create().then((created) => {
            if (created) run.openDeclaration();
          });
      }
    }, PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [status, busy, saying, sound, state, view]);

  return {
    status,
    sound,
    turnOnSound: () => setSound(true),
    stop: () => setStatus("stopped"),
  };
}
