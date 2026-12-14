import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DeviceActivity from "react-native-device-activity";

export const SELECTION_ID = "chip-blocklist"; // name we give the chosen apps
const SELECTION_KEY = "chip:selection"; // the saved app selection token
const BLOCKED_KEY = "chip:blocked"; // are apps currently blocked?

export async function getBlocked(): Promise<boolean> {
  return (await AsyncStorage.getItem(BLOCKED_KEY)) === "true";
}

export async function getSelection(): Promise<string | null> {
  return AsyncStorage.getItem(SELECTION_KEY);
}

// True only if the user has approved Screen Time access.
export async function screenTimeDenied(): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    const status = await Promise.resolve(DeviceActivity.getAuthorizationStatus());
    if (status === DeviceActivity.AuthorizationStatus.approved) return false;
    if (status === DeviceActivity.AuthorizationStatus.denied) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

// The screen people see when they open a blocked app.
function configureShield() {
  try {
    DeviceActivity.updateShield(
      {
        title: "Chip is blocking this app",
        subtitle: "You’re in a focus session. Tap your Chip to end it.",
        primaryButtonLabel: "OK",
        backgroundColor: { red: 20, green: 48, blue: 74 },
        titleColor: { red: 243, green: 235, blue: 221 },
        subtitleColor: { red: 157, green: 180, blue: 200 },
        primaryButtonBackgroundColor: { red: 242, green: 181, blue: 68 },
        primaryButtonLabelColor: { red: 20, green: 48, blue: 74 },
      },
      {
        primary: { type: "dismiss", behavior: "close" },
        secondary: { type: "dismiss", behavior: "close" },
      },
    );
  } catch (e) {
    console.warn("Could not set up the shield", e);
  }
}

export function mapSelection(token: string) {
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
    configureShield();
    DeviceActivity.blockSelection({ activitySelectionId: SELECTION_ID });
  } else {
    DeviceActivity.unblockSelection({ activitySelectionId: SELECTION_ID });
  }
  await AsyncStorage.setItem(BLOCKED_KEY, String(blocked));
  return "ok";
}

// Unblocks the chosen apps without touching any session record.
export async function unblockNow() {
  const token = await getSelection();
  if (token) mapSelection(token);
  DeviceActivity.unblockSelection({ activitySelectionId: SELECTION_ID });
}

export async function blockNow() {
  const token = await getSelection();
  if (!token) return;
  mapSelection(token);
  DeviceActivity.blockSelection({ activitySelectionId: SELECTION_ID });
}

export async function toggleBlocking() {
  return setBlocked(!(await getBlocked()));
}