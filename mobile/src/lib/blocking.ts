// Put this at src/lib/blocking.ts (or anywhere under src/ and fix the imports).
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DeviceActivity from "react-native-device-activity";

const SELECTION_ID = "chip-blocklist"; // name we give the chosen apps
const SELECTION_KEY = "chip:selection"; // the saved app selection token
const BLOCKED_KEY = "chip:blocked"; // are apps currently blocked?

export async function getBlocked(): Promise<boolean> {
  return (await AsyncStorage.getItem(BLOCKED_KEY)) === "true";
}

export async function getSelection(): Promise<string | null> {
  return AsyncStorage.getItem(SELECTION_KEY);
}

function mapSelection(token: string) {
  DeviceActivity.setFamilyActivitySelectionId({
    id: SELECTION_ID,
    familyActivitySelection: token,
  });
}

// Called from the app picker. If blocking is already on, unblock the old
// list first so apps you removed don't stay stuck behind the shield.
export async function saveSelection(token: string) {
  const blocked = await getBlocked();
  if (blocked) DeviceActivity.unblockSelection({ activitySelectionId: SELECTION_ID });
  await AsyncStorage.setItem(SELECTION_KEY, token);
  mapSelection(token);
  if (blocked) DeviceActivity.blockSelection({ activitySelectionId: SELECTION_ID });
}

export async function setBlocked(blocked: boolean): Promise<"ok" | "no-selection"> {
  const token = await getSelection();
  if (!token) return "no-selection";

  mapSelection(token);
  if (blocked) {
    DeviceActivity.blockSelection({ activitySelectionId: SELECTION_ID });
  } else {
    DeviceActivity.unblockSelection({ activitySelectionId: SELECTION_ID });
  }
  await AsyncStorage.setItem(BLOCKED_KEY, String(blocked));
  return "ok";
}

export async function toggleBlocking() {
  return setBlocked(!(await getBlocked()));
}