import "server-only";
import { usesMemoryStore } from "@/server/keyless";
import * as memory from "./sessions-memory";
import * as supabase from "./sessions-supabase";

export type { LoadedSession } from "./sessions-supabase";

// Chosen on every call, not when the file loads, so the build never needs the keys.
const store = () => (usesMemoryStore() ? memory : supabase);

export const sessionIdForKey: typeof supabase.sessionIdForKey = (...args) =>
  store().sessionIdForKey(...args);
export const addSessionKey: typeof supabase.addSessionKey = (...args) =>
  store().addSessionKey(...args);
export const findSession: typeof supabase.findSession = (...args) =>
  store().findSession(...args);
export const countPeople: typeof supabase.countPeople = (...args) =>
  store().countPeople(...args);
export const loadSession: typeof supabase.loadSession = (...args) =>
  store().loadSession(...args);
export const createSession: typeof supabase.createSession = (...args) =>
  store().createSession(...args);
export const savePendingAnswer: typeof supabase.savePendingAnswer = (...args) =>
  store().savePendingAnswer(...args);
export const saveState: typeof supabase.saveState = (...args) =>
  store().saveState(...args);
export const deleteSession: typeof supabase.deleteSession = (...args) =>
  store().deleteSession(...args);
export const logAiCall: typeof supabase.logAiCall = (...args) =>
  store().logAiCall(...args);
export const countAiCalls: typeof supabase.countAiCalls = (...args) =>
  store().countAiCalls(...args);
