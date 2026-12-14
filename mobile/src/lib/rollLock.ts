// One roll per attempt. Once you tap Roll, leaving the screen (back button,
// closing the app) uses up your roll. After that the only ways out are the
// emergency unlock or waiting: for your goal time, for the scheduled lock to
// end, or for the daily-limit cooldown to finish.
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "chip:rollLocks"; // { lockKey: expiresAt }

async function read(): Promise<Record<string, number>> {
  const raw = await AsyncStorage.getItem(KEY);
  const all = raw ? (JSON.parse(raw) as Record<string, number>) : {};
  const now = Date.now();
  // Drop locks that have run out.
  return Object.fromEntries(Object.entries(all).filter(([, until]) => until > now));
}

// Returns when the lock ends, or null if you can still roll.
export async function rollLockedUntil(key: string): Promise<number | null> {
  const until = (await read())[key];
  return until ?? null;
}

export async function lockRoll(key: string, until: number) {
  const all = await read();
  all[key] = until;
  await AsyncStorage.setItem(KEY, JSON.stringify(all));
}