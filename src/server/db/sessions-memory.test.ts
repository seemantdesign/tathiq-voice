import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { answerStep } from "@/flow/engine";
import {
  countAiCalls,
  countPeople,
  createSession,
  deleteSession,
  findSession,
  loadSession,
  logAiCall,
  recordRateEvent,
  savePendingAnswer,
  saveState,
} from "./sessions-memory";

const key = () => `key-${crypto.randomUUID()}`;
const log = { provider: "fake", model: "script", context: {}, durationMs: 1 };

describe("in-memory store", () => {
  it("saves a turn and loads it back", async () => {
    const keyHash = key();
    const created = await createSession(keyHash);
    const next = answerStep(created.state, { text: copy.chat.consent.agree });
    const version = await saveState(
      created.id,
      created.version,
      next,
      created.state,
    );
    expect(version).toBe(created.version + 1);
    const loaded = await loadSession(keyHash);
    expect(loaded?.state.consentVersion).toBe(copy.chat.consent.version);
    expect(loaded?.state.messages).toEqual(next.messages);
  });

  it("refuses a save based on an old version, like the database", async () => {
    const created = await createSession(key());
    const answer = { text: "34" };
    expect(
      await savePendingAnswer(created.id, created.version, answer),
    ).not.toBeNull();
    expect(
      await savePendingAnswer(created.id, created.version, answer),
    ).toBeNull();
  });

  it("never hands out its own copy of the state", async () => {
    const keyHash = key();
    await createSession(keyHash);
    const first = await loadSession(keyHash);
    first?.state.messages.pop();
    const second = await loadSession(keyHash);
    expect(second?.state.messages.length).toBe(
      (first?.state.messages.length ?? 0) + 1,
    );
  });

  it("deletes a session for good", async () => {
    const keyHash = key();
    const created = await createSession(keyHash);
    await deleteSession(keyHash);
    expect(await findSession(keyHash)).toBeNull();
    expect(await countPeople(created.id)).toBe(0);
  });

  it("counts AI calls and rate events within the hour", async () => {
    const created = await createSession(key());
    await logAiCall(created.id, log);
    await logAiCall(created.id, { ...log, error: "timeout" });
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    expect(await countAiCalls(created.id, hourAgo)).toBe(2);
    const network = `net-${crypto.randomUUID()}`;
    await recordRateEvent(network, "ai-call", hourAgo);
    expect(await recordRateEvent(network, "ai-call", hourAgo)).toBe(2);
    expect(await recordRateEvent(network, "email", hourAgo)).toBe(1);
  });
});
