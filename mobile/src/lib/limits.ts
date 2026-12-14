// Per-app daily limits (up to 8 apps).
//
// For each app you add, separately from the apps your Chip blocks:
//   30 min of use today  -> notification naming the app
//   60 min of use today  -> just that app is blocked for 30 minutes
//                           (or roll a task in Chip to get it back sooner)
//   after the 30 minutes, or after the task -> a "second wind" of 30 more
//                           minutes of use, then it can lock again.
//
// The Screen Time extension does the blocking, so it works even when Chip is
// closed. iOS counts total use across the day, not minutes in a row, and a
// count starts from when you add the app or switch limits on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { dayKey } from "./format";
import { getActive } from "./sessions";
import {
  configureShields,
  saveSelectionId,
  setActions,
  startMonitoring,
  stopMonitoring,
  unblockById,
} from "./screentime";

const LIST_KEY = "chip:appLimits";
const ON_KEY = "chip:limitOn";
const ARMED_KEY = "chip:limitArmedDay";

export const MAX_LIMIT_APPS = 8; // iOS allows about 20 monitors in total, and schedules use some
export const WARN_MIN = 30;
export const LIMIT_MIN = 60;
export const COOLDOWN_MIN = 30;
const WIND_WARN_MIN = 15; // second wind: warn after 15 more minutes...
const WIND_LIMIT_MIN = 30; // ...and block after 30 more

const DAY_MS = (24 * 60 - 1) * 60000; // a window that ends a minute before it started

export type AppLimit = { id: string; name: string; token: string };

const selectionId = (id: string) => `chip-app-${id}`;
const usageName = (id: string) => `chip-usage-${id}`;
const cooldownName = (id: string) => `chip-cooldown-${id}`;

const thr = (min: number) => ({ hour: Math.floor(min / 60), minute: min % 60 });

const usageEvents = (token: string, warn: number, limit: number) => [
  { eventName: "warn", familyActivitySelection: token, threshold: thr(warn), includesPastActivity: false },
  { eventName: "limit", familyActivitySelection: token, threshold: thr(limit), includesPastActivity: false },
];

export async function getAppLimits(): Promise<AppLimit[]> {
  const raw = await AsyncStorage.getItem(LIST_KEY);
  return raw ? (JSON.parse(raw) as AppLimit[]) : [];
}

async function saveList(list: AppLimit[]) {
  await AsyncStorage.setItem(LIST_KEY, JSON.stringify(list));
}

export async function limitEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ON_KEY)) === "true";
}

// The actions the Screen Time extension runs by itself for one app.
function configureAppActions(app: AppLimit) {
  const usage = usageName(app.id);
  const cooldown = cooldownName(app.id);
  const sel = selectionId(app.id);

  setActions(
    usage,
    "eventDidReachThreshold",
    [
      {
        type: "sendNotification",
        payload: {
          title: `Time to wrap up with ${app.name}?`,
          body: `You’re getting close to today’s limit on ${app.name}.`,
          sound: "default",
        },
      },
    ],
    "warn",
  );

  setActions(
    usage,
    "eventDidReachThreshold",
    [
      { type: "blockSelection", familyActivitySelectionId: sel, shieldId: "limit" },
      {
        type: "sendNotification",
        payload: {
          title: `${app.name} is locked`,
          body: "Locked for 30 minutes. Open Chip to roll a task and get back in sooner.",
          sound: "default",
        },
      },
      {
        type: "startMonitoring",
        activityName: cooldown,
        deviceActivityEvents: [],
        intervalStartDelayMs: 0,
        intervalEndDelayMs: COOLDOWN_MIN * 60000,
      },
    ],
    "limit",
  );

  setActions(cooldown, "intervalDidEnd", [
    { type: "unblockSelection", familyActivitySelectionId: sel },
    {
      type: "startMonitoring",
      activityName: usage,
      deviceActivityEvents: usageEvents(app.token, WIND_WARN_MIN, WIND_LIMIT_MIN),
      intervalStartDelayMs: 0,
      intervalEndDelayMs: DAY_MS,
    },
  ]);
}

async function armApp(app: AppLimit) {
  saveSelectionId(selectionId(app.id), app.token);
  configureShields();
  configureAppActions(app);
  await stopMonitoring([usageName(app.id), cooldownName(app.id)]);
  await startMonitoring(
    usageName(app.id),
    { intervalStart: { hour: 0, minute: 0 }, intervalEnd: { hour: 23, minute: 59 }, repeats: true },
    usageEvents(app.token, WARN_MIN, LIMIT_MIN),
  );
}

export async function armUsageLimit() {
  if (!(await limitEnabled())) return;
  for (const app of await getAppLimits()) {
    try {
      await armApp(app);
    } catch (e) {
      console.warn("Could not set up the limit for", app.name, e);
    }
  }
  await AsyncStorage.setItem(ARMED_KEY, dayKey(Date.now()));
}

export async function addAppLimit(name: string, token: string): Promise<"ok" | "full"> {
  const list = await getAppLimits();
  if (list.length >= MAX_LIMIT_APPS) return "full";
  const app: AppLimit = { id: Date.now().toString(36), name: name.trim(), token };
  await saveList([...list, app]);
  saveSelectionId(selectionId(app.id), app.token);
  if (await limitEnabled()) await armApp(app);
  return "ok";
}

export async function removeAppLimit(id: string) {
  await stopMonitoring([usageName(id), cooldownName(id)]);
  if (!(await getActive())) unblockById(selectionId(id));
  await saveList((await getAppLimits()).filter((a) => a.id !== id));
}

export async function setLimitEnabled(on: boolean) {
  await AsyncStorage.setItem(ON_KEY, String(on));
  if (on) return armUsageLimit();
  for (const app of await getAppLimits()) {
    await stopMonitoring([usageName(app.id), cooldownName(app.id)]);
    if (!(await getActive())) unblockById(selectionId(app.id));
  }
}

// Called when the app opens: re-arms once per day, since the "second wind"
// window above doesn't repeat by itself.
export async function ensureLimitArmed() {
  if (!(await limitEnabled())) return;
  if ((await AsyncStorage.getItem(ARMED_KEY)) !== dayKey(Date.now())) await armUsageLimit();
}

// Unblocks one app after the roll-a-task challenge, then starts a fresh 30 minutes for it.
// Rolling a task unlocks every limited app at once.
export async function liftAllLimits() {
  for (const app of await getAppLimits()) await liftAppLimit(app.id);
}

export async function liftAppLimit(id: string) {
  const app = (await getAppLimits()).find((a) => a.id === id);
  if (!app) return;
  await stopMonitoring([cooldownName(id)]);
  if (!(await getActive())) unblockById(selectionId(id));
  if (!(await limitEnabled())) return;

  const now = new Date();
  const end = new Date(now.getTime() + DAY_MS);
  await startMonitoring(
    usageName(id),
    {
      intervalStart: { hour: now.getHours(), minute: now.getMinutes() },
      intervalEnd: { hour: end.getHours(), minute: end.getMinutes() },
      repeats: false,
    },
    usageEvents(app.token, WIND_WARN_MIN, WIND_LIMIT_MIN),
  );
}