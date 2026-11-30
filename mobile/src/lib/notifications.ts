// NEW: src/lib/notifications.ts
import * as Notifications from "expo-notifications";

const HOUR = 60 * 60 * 1000;

// Asks iOS for permission only if we haven't asked yet.
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync();
    return next.granted;
  } catch (e) {
    console.warn("Notification permission failed", e);
    return false;
  }
}

// Schedules a reminder 24 hours and 1 hour before the deadline.
// These are local to the phone: nothing is sent to a server.
export async function scheduleDeadlineReminders(
  title: string,
  deadline: number,
): Promise<string[]> {
  const ids: string[] = [];
  const now = Date.now();
  const points = [
    { at: deadline - 24 * HOUR, when: "in 24 hours" },
    { at: deadline - HOUR, when: "in 1 hour" },
  ];

  for (const p of points) {
    if (p.at <= now + 5000) continue; // already past, skip
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: { title: "Deadline coming up", body: `${title} is due ${p.when}.` },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(p.at),
        },
      });
      ids.push(id);
    } catch (e) {
      console.warn("Could not schedule reminder", e);
    }
  }
  return ids;
}

export async function cancelReminders(ids?: string[]) {
  for (const id of ids ?? []) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Already fired or removed, nothing to do.
    }
  }
}