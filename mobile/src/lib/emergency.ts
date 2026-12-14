import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import { activeScheduleNow, endScheduledLockEarly } from "./schedules";
import { Session, endSession, getActive } from "./sessions";

const USED_KEY = "chip:emergencyUsedOn";

// Local calendar date, so the unlock resets at your midnight.
function todayKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Does not stack: an unused one yesterday doesn't give you two today.
export async function emergencyAvailable(): Promise<boolean> {
  return (await AsyncStorage.getItem(USED_KEY)) !== todayKey();
}

export type EmergencyResult =
  | { status: "ok"; session: Session }
  | { status: "ok-lock" } // a scheduled lock was ended
  | { status: "used" | "no-session" | "cancelled" | "unavailable" };

export async function runEmergencyUnlock(): Promise<EmergencyResult> {
  // It works on a running session, or on a scheduled lock when no session is running.
  const active = await getActive();
  if (!active && !(await activeScheduleNow())) return { status: "no-session" };
  if (!(await emergencyAvailable())) return { status: "used" };

  // Needs Face ID, Touch ID or a device passcode to be set up.
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) {
    return { status: "unavailable" };
  }

  const auth = await LocalAuthentication.authenticateAsync({
    promptMessage: "Confirm emergency unlock",
    cancelLabel: "Cancel",
  });
  if (!auth.success) return { status: "cancelled" };

  if (!active) {
    await endScheduledLockEarly();
    await AsyncStorage.setItem(USED_KEY, todayKey());
    return { status: "ok-lock" };
  }

  // Ends the session like a normal stop, so it is scored as one.
  const session = await endSession("emergency");
  if (!session) return { status: "no-session" };
  await AsyncStorage.setItem(USED_KEY, todayKey());
  return { status: "ok", session };
}

// Development only: lets you test the unlock more than once a day.
export async function resetEmergency() {
  await AsyncStorage.removeItem(USED_KEY);
}