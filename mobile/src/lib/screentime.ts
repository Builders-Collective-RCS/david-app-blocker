// One place for the Screen Time calls used by schedules and the daily limit.
//
// The calls go through `any` on purpose: these functions (configureActions,
// startMonitoring, stopMonitoring, isShieldActive, the shield id argument) come
// from react-native-device-activity and could not be type-checked or run when
// this file was written. If one of them is named differently in your installed
// version (see node_modules/react-native-device-activity), fix it here only.
import * as DeviceActivity from "react-native-device-activity";

const DA = DeviceActivity as any;

export type Hm = { hour: number; minute: number; weekday?: number };

// Extra shield screens, so the blocked screen can explain WHY it is blocked.
export const SHIELDS = {
  limit: {
    title: "Daily limit reached",
    subtitle: "You’ve used this app a lot today. Open Chip to roll a task, or wait 30 minutes.",
  },
  schedule: {
    title: "Scheduled lock",
    subtitle: "Chip is locking these apps right now. Open Chip if you really need out.",
  },
} as const;

export function configureShields() {
  for (const [id, text] of Object.entries(SHIELDS)) {
    try {
      DA.updateShield(
        {
          title: text.title,
          subtitle: text.subtitle,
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
        id,
      );
    } catch (e) {
      console.warn("Could not set up shield", id, e);
    }
  }
}

// Actions run by the Screen Time extension itself, even if Chip is closed.
export function setActions(
  activityName: string,
  callbackName: string,
  actions: Record<string, unknown>[],
  eventName?: string,
) {
  DA.configureActions({ activityName, callbackName, eventName, actions });
}

export async function startMonitoring(
  activityName: string,
  schedule: { intervalStart: Hm; intervalEnd: Hm; repeats: boolean },
  events: Record<string, unknown>[] = [],
) {
  await DA.startMonitoring(activityName, schedule, events);
}

export async function stopMonitoring(activityNames?: string[]) {
  try {
    await DA.stopMonitoring(activityNames);
  } catch (e) {
    console.warn("Could not stop monitoring", e);
  }
}

// True while any app is behind a shield. False if the call isn't available.
export function shieldActive(): boolean {
  try {
    return !!DA.isShieldActive?.();
  } catch {
    return false;
  }
}

// Saves a selection under a name, so blocking and usage limits can refer to it.
export function saveSelectionId(id: string, token: string) {
  DA.setFamilyActivitySelectionId({ id, familyActivitySelection: token });
}

// How many apps, categories and websites a selection holds. Null if we can't
// tell, in which case the caller should allow it.
// The library's own metadata call returned 0 for real selections on a device,
// so first read the token itself (it is base64-encoded JSON from iOS), and only
// use the library's numbers if they are non-zero.
export function selectionCounts(
  token: string,
): { apps: number; categories: number; websites: number } | null {
  try {
    const atobFn = (globalThis as any).atob as ((s: string) => string) | undefined;
    if (atobFn) {
      const json = JSON.parse(atobFn(token));
      if (__DEV__) console.log("[screentime] decoded token keys:", Object.keys(json ?? {}).join(","));
      const n = (k: string) => (Array.isArray(json?.[k]) ? json[k].length : null);
      const apps = n("applicationTokens");
      if (apps !== null) {
        return { apps, categories: n("categoryTokens") ?? 0, websites: n("webDomainTokens") ?? 0 };
      }
    }
  } catch (e) {
    if (__DEV__) console.log("[screentime] could not decode token:", String(e));
  }
  try {
    const m = DA.activitySelectionMetadata({ activitySelection: token, familyActivitySelection: token });
    if (__DEV__) console.log("[screentime] raw selection metadata:", JSON.stringify(m));
    const apps = Number(m?.applicationCount ?? 0);
    if (apps > 0) {
      return {
        apps,
        categories: Number(m?.categoryCount ?? 0),
        websites: Number(m?.webdomainCount ?? m?.webDomainCount ?? 0),
      };
    }
  } catch {}
  return null; // can't tell: don't block the user
}

// Unblocks a saved selection by name.
export function unblockById(id: string) {
  try {
    DA.unblockSelection({ activitySelectionId: id });
  } catch (e) {
    console.warn("Could not unblock", id, e);
  }
}