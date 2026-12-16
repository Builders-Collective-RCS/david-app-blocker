import AsyncStorage from "@react-native-async-storage/async-storage";
import { track } from "./analytics";
import { setBlocked } from "./blocking";
import { addDailyTime } from "./streak";
import { getTasks } from "./tasks";
import { endSessionActivity, showSessionActivity } from "../widgets/NyeLiveActivity";

const ACTIVE_KEY = "chip:active";
const SESSIONS_KEY = "chip:sessions";
const MAX_STORED = 200;

export const GOAL_OPTIONS = [30, 60, 120]; // minutes

export type EndedBy = "chip" | "emergency" | "task" | "schedule";

export type ActiveSession = { startedAt: number; goalMin: number; taskId?: string };
export type Session = {
  startedAt: number;
  endedAt: number;
  goalMin: number;
  durationMin: number;
  score: number;
  taskId?: string;
  taskTitle?: string; // kept on this phone only, never sent to analytics
  kind?: "focus" | "schedule"; // missing = focus (older sessions)
  endedBy?: EndedBy; // missing = chip (older sessions)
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

// Saves a finished session and adds its time to the day totals (for streaks).
export async function recordSession(session: Session) {
  const sessions = await getSessions();
  const next = [...sessions, session].slice(-MAX_STORED);
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
  await addDailyTime(session.startedAt, session.endedAt);
}

export async function startSession(
  goalMin: number,
  taskId?: string,
  source: "tag" | "app" = "app",
): Promise<"ok" | "no-selection"> {
  const result = await setBlocked(true);
  if (result !== "ok") return result;
  const active: ActiveSession = { startedAt: Date.now(), goalMin, taskId };
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
  showSessionActivity(active.startedAt, active.goalMin); // lock screen timer
  track("Session Started", { goalMin, source, hasTask: !!taskId });
  return "ok";
}

export async function endSession(endedBy: EndedBy = "chip"): Promise<Session | null> {
  const active = await getActive();
  await setBlocked(false);
  if (!active) {
    endSessionActivity(); // clear a leftover lock screen timer
    return null;
  }

  const endedAt = Date.now();
  const durationMin = minutesBetween(active.startedAt, endedAt);
  const taskTitle = active.taskId
    ? (await getTasks()).find((t) => t.id === active.taskId)?.title
    : undefined;
  const session: Session = {
    startedAt: active.startedAt,
    endedAt,
    goalMin: active.goalMin,
    durationMin,
    score: scoreSession(durationMin, active.goalMin),
    taskId: active.taskId,
    taskTitle,
    kind: "focus",
    endedBy,
  };

  await recordSession(session);
  await AsyncStorage.removeItem(ACTIVE_KEY);
  endSessionActivity();

  track("Session Ended", {
    goalMin: session.goalMin,
    durationMin: session.durationMin,
    score: session.score,
    reachedGoal: session.durationMin >= session.goalMin,
    endedBy,
    hasTask: !!session.taskId,
  });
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