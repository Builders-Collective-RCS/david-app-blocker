// One evening nudge at 8 PM if you haven't hit today's goal yet.
// It is scheduled on the phone for tonight and the next two evenings, and it is
// redone every time the numbers change or the app opens, so finishing your
// goal (or opening Chip and doing a session) cancels tonight's.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { ensureNotificationPermission } from "./notifications";

const ON_KEY = "chip:eveningReminder";
const IDS_KEY = "chip:eveningReminderIds";
const EVENING_HOUR = 20; // 8 PM
const DAYS_AHEAD = 3;

export async function eveningReminderOn(): Promise<boolean> {
  return (await AsyncStorage.getItem(ON_KEY)) !== "false"; // on unless turned off
}

export async function setEveningReminderOn(on: boolean) {
  await AsyncStorage.setItem(ON_KEY, String(on));
}

type Info = { streak: number; todayMin: number; goalMin: number; todayDone: boolean };

function message(streak: number, todayMin: number, goalMin: number): { title: string; body: string } {
  const left = Math.max(1, Math.ceil(goalMin - todayMin));
  if (todayMin >= 1) {
    return {
      title: `${left} minutes short`,
      body: "You started today. Don’t let it count for nothing. Finish it before midnight.",
    };
  }
  if (streak > 0) {
    return {
      title: "Not even one session today?",
      body: `Your ${streak}-day streak ends at midnight. A whole day went by without trying to focus.`,
    };
  }
  return {
    title: "Not even one session today?",
    body: "A whole day went by without a single attempt to focus. Tomorrow can start tonight.",
  };
}

// Replaces the scheduled nudges with fresh ones.
export async function syncEveningReminder(info: Info) {
  try {
    const old = JSON.parse((await AsyncStorage.getItem(IDS_KEY)) ?? "[]") as string[];
    for (const id of old) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
    await AsyncStorage.setItem(IDS_KEY, "[]");

    if (!(await eveningReminderOn())) return;
    // Ask once, at a good moment (after you've done something). Otherwise only use
    // permission that's already there.
    const allowed =
      info.todayMin >= 1
        ? await ensureNotificationPermission()
        : (await Notifications.getPermissionsAsync()).granted;
    if (!allowed) return;

    const ids: string[] = [];
    for (let d = 0; d < DAYS_AHEAD; d++) {
      const at = new Date();
      at.setDate(at.getDate() + d);
      at.setHours(EVENING_HOUR, 0, 0, 0);
      if (at.getTime() <= Date.now() + 60000) continue; // already past
      if (d === 0 && info.todayDone) continue; // goal done today
      const { title, body } = message(info.streak, d === 0 ? info.todayMin : 0, info.goalMin);
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: { title, body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
        }),
      );
    }
    await AsyncStorage.setItem(IDS_KEY, JSON.stringify(ids));
  } catch (e) {
    console.warn("Could not schedule the evening reminder", e);
  }
}