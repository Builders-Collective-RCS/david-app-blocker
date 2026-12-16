import AsyncStorage from "@react-native-async-storage/async-storage";
import { updateStreakWidget } from "../widgets/DummyWidget";
import { syncEveningReminder } from "./eveningReminder";
import { dayKey } from "./format";

const DAILY_KEY = "chip:daily"; // { "2026-12-06": minutesHeld }
const GOAL_KEY = "chip:streakGoal";

export const STREAK_GOAL_OPTIONS = [30, 60, 90]; // minutes per day
export const DEFAULT_STREAK_GOAL = 60;
export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7; // earn a freeze every 7 days of streak
const STARTER_FREEZES = 1;

export type Daily = Record<string, number>;
export type DayState = "done" | "frozen" | "missed" | "today";

export async function getStreakGoal(): Promise<number> {
  const raw = await AsyncStorage.getItem(GOAL_KEY);
  const n = raw ? Number(raw) : DEFAULT_STREAK_GOAL;
  return STREAK_GOAL_OPTIONS.includes(n) ? n : DEFAULT_STREAK_GOAL;
}

export async function setStreakGoal(min: number) {
  await AsyncStorage.setItem(GOAL_KEY, String(min));
  await refreshStreakWidget();
}

// Splits a stretch of time across calendar days, so an overnight lock
// counts toward both days.
function spread(startedAt: number, endedAt: number): Daily {
  const out: Daily = {};
  let cursor = startedAt;
  while (cursor < endedAt) {
    const d = new Date(cursor);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const chunkEnd = Math.min(endedAt, nextMidnight);
    const key = dayKey(cursor);
    out[key] = (out[key] ?? 0) + (chunkEnd - cursor) / 60000;
    cursor = chunkEnd;
  }
  return out;
}

export async function getDaily(): Promise<Daily> {
  const raw = await AsyncStorage.getItem(DAILY_KEY);
  if (raw) return JSON.parse(raw) as Daily;

  // First run of this feature: build the history from saved sessions.
  const sessionsRaw = await AsyncStorage.getItem("chip:sessions");
  const sessions = sessionsRaw
    ? (JSON.parse(sessionsRaw) as { startedAt: number; endedAt: number }[])
    : [];
  const daily: Daily = {};
  for (const s of sessions) {
    for (const [k, m] of Object.entries(spread(s.startedAt, s.endedAt))) daily[k] = (daily[k] ?? 0) + m;
  }
  await AsyncStorage.setItem(DAILY_KEY, JSON.stringify(daily));
  return daily;
}

export async function addDailyTime(startedAt: number, endedAt: number) {
  const daily = await getDaily();
  for (const [k, m] of Object.entries(spread(startedAt, endedAt))) {
    daily[k] = Math.round(((daily[k] ?? 0) + m) * 10) / 10;
  }
  await AsyncStorage.setItem(DAILY_KEY, JSON.stringify(daily));
  await refreshStreakWidget();
}

export type StreakInfo = {
  streak: number;
  best: number;
  freezes: number;
  goal: number;
  todayMin: number;
  todayDone: boolean;
  days: Record<string, DayState>;
};

// The streak is worked out from the day totals every time, so it can never
// get out of sync. A missed day uses a freeze if you have one, otherwise the
// streak resets. You earn a freeze every 7 days, up to MAX_FREEZES.
export function computeStreak(daily: Daily, goal: number, now = Date.now()): StreakInfo {
  const todayKey = dayKey(now);
  const keys = Object.keys(daily).filter((k) => daily[k] > 0).sort();
  const days: Record<string, DayState> = {};
  let streak = 0;
  let best = 0;
  let freezes = STARTER_FREEZES;

  const hit = () => {
    streak++;
    best = Math.max(best, streak);
    if (streak % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
  };

  if (keys.length > 0) {
    const [y, m, d] = keys[0].split("-").map(Number);
    // Local noon avoids daylight-saving surprises when stepping day by day.
    const cursor = new Date(y, m - 1, d, 12);
    for (;;) {
      const key = dayKey(cursor.getTime());
      if (key >= todayKey) break;
      if ((daily[key] ?? 0) >= goal) {
        hit();
        days[key] = "done";
      } else if (streak > 0 && freezes > 0) {
        freezes--;
        days[key] = "frozen";
      } else {
        streak = 0;
        days[key] = "missed";
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  const todayMin = Math.floor(daily[todayKey] ?? 0);
  const todayDone = (daily[todayKey] ?? 0) >= goal;
  if (todayDone) hit();
  days[todayKey] = todayDone ? "done" : "today";

  return { streak, best, freezes, goal, todayMin, todayDone, days };
}

// Pushes the current streak to the home screen widget. Called whenever the
// numbers change and whenever the app comes to the front.
export async function refreshStreakWidget() {
  try {
    const goal = await getStreakGoal();
    const s = computeStreak(await getDaily(), goal);
    updateStreakWidget({
      streak: s.streak,
      freezes: s.freezes,
      todayMin: s.todayMin,
      goalMin: goal,
      todayDone: s.todayDone,
    });
    await syncEveningReminder({ streak: s.streak, todayMin: s.todayMin, goalMin: goal, todayDone: s.todayDone });
  } catch (e) {
    console.warn("Could not refresh the streak widget", e);
  }
}