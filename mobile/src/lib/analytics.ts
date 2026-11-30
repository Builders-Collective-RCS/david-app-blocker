// NEW: src/lib/analytics.ts
import * as amplitude from "@amplitude/analytics-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Expo only exposes variables that start with EXPO_PUBLIC_ to the app.
// If your .env.example uses a different name, change it on this line.
const API_KEY = process.env.EXPO_PUBLIC_AMPLITUDE_API_KEY ?? "";

const ENABLED_KEY = "chip:analyticsOn";
let started = false;

// On by default. Turned off only if the user switches it off in Settings.
export async function isAnalyticsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ENABLED_KEY)) !== "false";
}

export async function initAnalytics() {
  if (started) return;
  if (!API_KEY) {
    console.warn("Amplitude key missing, analytics is off. Check your .env file.");
    return;
  }
  started = true;
  try {
    const enabled = await isAnalyticsEnabled();
    // init(apiKey, userId, options): no user ID, so everything stays anonymous.
    amplitude.init(API_KEY, undefined, {
      optOut: !enabled,
      trackingOptions: {
        adid: false,
        appSetId: false,
        carrier: false,
        deviceManufacturer: false,
        deviceModel: false,
        idfv: false,
        ipAddress: false,
        language: false,
        osName: true,
        osVersion: true,
        platform: true,
      },
      // Only app opens and sessions. No taps, no network tracking.
      autocapture: { sessions: true, appLifecycles: true },
    });
  } catch (e) {
    console.warn("Could not start analytics", e);
  }
}

export async function setAnalyticsEnabled(on: boolean) {
  await AsyncStorage.setItem(ENABLED_KEY, String(on));
  if (!started) return;
  try {
    amplitude.setOptOut(!on);
  } catch (e) {
    console.warn("Could not change analytics setting", e);
  }
}

// Never put names, task titles, or anything typed by the user in here.
export function track(event: string, props?: Record<string, string | number | boolean>) {
  if (!started) return;
  try {
    amplitude.track(event, props);
  } catch (e) {
    console.warn("Could not log event", e);
  }
}