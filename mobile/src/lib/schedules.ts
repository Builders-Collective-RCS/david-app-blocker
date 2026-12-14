// Scheduled locks: your apps lock by themselves at set times.
// The lock and unlock are done by the Screen Time extension, so they happen
// even if Chip is closed. Ending one early means rolling a task in Chip.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SELECTION_ID, getSelection, mapSelection, unblockNow } from "./blocking";
import { configureShields, setActions, startMonitoring, stopMonitoring } from "./screentime";
import { getActive, minutesBetween, recordSession, scoreSession } from "./sessions";

const KEY = "chip:schedules";
const ACTIVITIES_KEY = "chip:schedActivities"; // names we registered with iOS
const SKIP_KEY = "chip:schedSkip"; // { occurrenceKey: whenEndedEarly }
const DONE_KEY = "chip:schedDone"; // occurrence keys already added to reports

export const MIN_LOCK_MIN = 15; // iOS won't monitor anything shorter

export type Schedule = {
  id: string;
  name: string;
  days: number[]; // Apple weekday numbers: 1 = Sunday ... 7 = Saturday
  startMin: number; // minutes after midnight
  endMin: number; // if not after startMin, the lock runs overnight
  enabled: boolean;
  createdAt: number;
};

export type Occurrence = { key: string; schedule: Schedule; startTs: number; endTs: number };

export const durationMin = (s: Pick<Schedule, "startMin" | "endMin">) =>
  (s.endMin - s.startMin + 1440) % 1440 || 1440;

export async function getSchedules(): Promise<Schedule[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Schedule[]) : [];
}

async function save(list: Schedule[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  await syncSchedules();
}

export async function addSchedule(input: Omit<Schedule, "id" | "createdAt" | "enabled">) {
  const s: Schedule = {
    ...input,
    id: Date.now().toString(36),
    enabled: true,
    createdAt: Date.now(),
  };
  await save([...(await getSchedules()), s]);
}

export async function setScheduleEnabled(id: string, enabled: boolean) {
  await save((await getSchedules()).map((s) => (s.id === id ? { ...s, enabled } : s)));
}

export async function deleteSchedule(id: string) {
  await save((await getSchedules()).filter((s) => s.id !== id));
}

// Registers every enabled schedule with iOS (one entry per weekday).
export async function syncSchedules() {
  const oldNames = JSON.parse((await AsyncStorage.getItem(ACTIVITIES_KEY)) ?? "[]") as string[];
  if (oldNames.length) await stopMonitoring(oldNames);

  const token = await getSelection();
  const list = (await getSchedules()).filter((s) => s.enabled);
  if (!token || list.length === 0) return AsyncStorage.setItem(ACTIVITIES_KEY, "[]");

  mapSelection(token);
  configureShields();

  const names: string[] = [];
  for (const s of list) {
    const everyDay = s.days.length === 7;
    const wraps = s.endMin <= s.startMin;
    for (const day of everyDay ? [0] : s.days) {
      const name = `chip-sched-${s.id}-${day}`;
      const endDay = day === 0 ? undefined : wraps ? (day % 7) + 1 : day;
      setActions(name, "intervalDidStart", [
        { type: "blockSelection", familyActivitySelectionId: SELECTION_ID, shieldId: "schedule" },
      ]);
      setActions(name, "intervalDidEnd", [
        { type: "unblockSelection", familyActivitySelectionId: SELECTION_ID },
      ]);
      try {
        await startMonitoring(name, {
          intervalStart: {
            hour: Math.floor(s.startMin / 60),
            minute: s.startMin % 60,
            ...(day === 0 ? {} : { weekday: day }),
          },
          intervalEnd: {
            hour: Math.floor(s.endMin / 60),
            minute: s.endMin % 60,
            ...(endDay === undefined ? {} : { weekday: endDay }),
          },
          repeats: true,
        });
        names.push(name);
      } catch (e) {
        console.warn("Could not start schedule", name, e);
      }
    }
  }
  await AsyncStorage.setItem(ACTIVITIES_KEY, JSON.stringify(names));
}

// Every time this schedule runs between two moments.
function occurrences(s: Schedule, fromTs: number, toTs: number): Occurrence[] {
  const out: Occurrence[] = [];
  const d = new Date(fromTs);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - 1); // an overnight lock may have started yesterday
  while (d.getTime() <= toTs) {
    if (s.days.includes(d.getDay() + 1)) {
      const startTs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, s.startMin).getTime();
      const endTs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, s.startMin + durationMin(s)).getTime();
      out.push({ key: `${s.id}@${startTs}`, schedule: s, startTs, endTs });
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

async function getSkips(): Promise<Record<string, number>> {
  return JSON.parse((await AsyncStorage.getItem(SKIP_KEY)) ?? "{}");
}

// The scheduled lock running right now, unless it was ended early.
export async function activeScheduleNow(now = Date.now()): Promise<Occurrence | null> {
  const skips = await getSkips();
  for (const s of (await getSchedules()).filter((x) => x.enabled)) {
    for (const o of occurrences(s, now - 24 * 3600000, now)) {
      if (o.startTs <= now && now < o.endTs && !(o.key in skips)) return o;
    }
  }
  return null;
}

// After the roll-a-task challenge.
export async function endScheduledLockEarly(now = Date.now()) {
  const o = await activeScheduleNow(now);
  if (!o) return;
  const skips = await getSkips();
  skips[o.key] = now;
  await AsyncStorage.setItem(SKIP_KEY, JSON.stringify(skips));
  if (!(await getActive())) await unblockNow();
  await settleSchedules(now);
}

// Turns finished (or ended-early) locks into session reports and streak time.
export async function settleSchedules(now = Date.now()) {
  const skips = await getSkips();
  const done = new Set<string>(JSON.parse((await AsyncStorage.getItem(DONE_KEY)) ?? "[]"));
  let changed = false;

  for (const s of await getSchedules()) {
    const from = Math.max(s.createdAt, now - 7 * 24 * 3600000);
    for (const o of occurrences(s, from, now)) {
      if (o.startTs < s.createdAt || done.has(o.key)) continue;
      const skippedAt = skips[o.key];
      if (skippedAt === undefined && o.endTs > now) continue; // still running

      const endedAt = skippedAt ?? o.endTs;
      const held = minutesBetween(o.startTs, endedAt);
      const goal = durationMin(s);
      await recordSession({
        startedAt: o.startTs,
        endedAt,
        goalMin: goal,
        durationMin: held,
        score: scoreSession(held, goal),
        taskTitle: s.name,
        kind: "schedule",
        endedBy: skippedAt === undefined ? "schedule" : "task",
      });
      done.add(o.key);
      changed = true;
    }
  }
  if (changed) await AsyncStorage.setItem(DONE_KEY, JSON.stringify([...done].slice(-200)));
}
