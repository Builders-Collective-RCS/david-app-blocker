import AsyncStorage from "@react-native-async-storage/async-storage";
import { setBlocked } from "./blocking";

const ACTIVE_KEY = "chip:active";
const SESSIONS_KEY = "chip:sessions";
const MAX_STORED = 200;

export const GOAL_OPTIONS = [15, 30, 45, 60, 90, 120]; // minutes

export type ActiveSession = { startedAt: number; goalMin: number };
export type Session = {
  startedAt: number;
  endedAt: number;
  goalMin: number;
  durationMin: number;
  score: number;
};

export function scoreSession(durationMin: number, goalMin: number): number {
  return durationMin >= goalMin ? durationMin : -(goalMin - durationMin);
}

export function minutesBetween(from: number, to: number): number {
  return Math.round((to - from) / 60000);
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export async function getActive(): Promise<ActiveSession | null> {
  const raw = await AsyncStorage.getItem(ACTIVE_KEY);
  return raw ? (JSON.parse(raw) as ActiveSession) : null;
}

export async function getSessions(): Promise<Session[]> {
  const raw = await AsyncStorage.getItem(SESSIONS_KEY);
  return raw ? (JSON.parse(raw) as Session[]) : [];
}

export async function startSession(goalMin: number): Promise<"ok" | "no-selection"> {
  const result = await setBlocked(true);
  if (result !== "ok") return result;
  const active: ActiveSession = { startedAt: Date.now(), goalMin };
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
  return "ok";
}

export async function endSession(): Promise<Session | null> {
  const active = await getActive();
  await setBlocked(false);
  if (!active) return null;

  const endedAt = Date.now();
  const durationMin = minutesBetween(active.startedAt, endedAt);
  const session: Session = {
    startedAt: active.startedAt,
    endedAt,
    goalMin: active.goalMin,
    durationMin,
    score: scoreSession(durationMin, active.goalMin),
  };

  const sessions = await getSessions();
  const next = [...sessions, session].slice(-MAX_STORED);
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
  await AsyncStorage.removeItem(ACTIVE_KEY);
  return session;
}

export function getStats(sessions: Session[]) {
  const count = sessions.length;
  const total = sessions.reduce((sum, s) => sum + s.durationMin, 0);
  const avg = count ? Math.round(total / count) : 0;
  const last = sessions.slice(-10);
  const score = last.length
    ? Math.round(last.reduce((sum, s) => sum + s.score, 0) / last.length)
    : 0;
  return { count, total, avg, score };
}