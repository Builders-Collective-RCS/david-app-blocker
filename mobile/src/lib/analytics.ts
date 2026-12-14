// src/lib/analytics.ts
import * as amplitude from "@amplitude/analytics-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";

// Expo only exposes variables that start with EXPO_PUBLIC_ to the app, and it
// bakes them in when the app is bundled. After changing .env, restart with
// `npx expo start -c` so the old value isn't cached.
const API_KEY = process.env.EXPO_PUBLIC_AMPLITUDE_API_KEY ?? "";
// Only needed if your Amplitude project is in the EU: set EXPO_PUBLIC_AMPLITUDE_SERVER_ZONE=EU
const SERVER_ZONE = process.env.EXPO_PUBLIC_AMPLITUDE_SERVER_ZONE === "EU" ? "EU" : "US";

const ENABLED_KEY = "chip:analyticsOn";

type Props = Record<string, string | number | boolean>;

let initStarted = false;
let ready = false; // true only once amplitude.init() has actually been called
const pending: { event: string; props?: Props }[] = []; // events from before init finished

// On by default. Turned off only if the user switches it off in Settings.
export async function isAnalyticsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ENABLED_KEY)) !== "false";
}

// For the development row in Settings.
export function analyticsStatus() {
  return { keyFound: !!API_KEY, ready, zone: SERVER_ZONE };
}

export async function initAnalytics() {
  if (initStarted) return;
  initStarted = true;
  if (!API_KEY) {
    console.warn("[analytics] Amplitude key missing, analytics is off. Add it to .env, then run `npx expo start -c`.");
    return;
  }
  try {
    const enabled = await isAnalyticsEnabled();
    // The SDK's log level type is only reachable this way across versions.
    const levels = (amplitude as any).Types?.LogLevel;
    // init(apiKey, userId, options): no user ID, so everything stays anonymous.
    amplitude.init(API_KEY, undefined, {
      optOut: !enabled,
      serverZone: SERVER_ZONE,
      // In development, print what the SDK does so problems are visible in the Metro log.
      ...(__DEV__ && levels ? { logLevel: levels.Debug } : {}),
      // Send quickly in development so a test event shows up within seconds.
      ...(__DEV__ ? { flushIntervalMillis: 2000, flushQueueSize: 1 } : {}),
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
    ready = true;
    if (__DEV__) console.log(`[analytics] started (${SERVER_ZONE}), ${pending.length} queued event(s)`);

    // Events that happened while we were starting up.
    for (const e of pending.splice(0)) amplitude.track(e.event, e.props);

    // Make sure queued events go out when the app is closed or backgrounded.
    AppState.addEventListener("change", (state) => {
      if (state !== "active") amplitude.flush();
    });
  } catch (e) {
    console.warn("[analytics] Could not start", e);
  }
}

export async function setAnalyticsEnabled(on: boolean) {
  await AsyncStorage.setItem(ENABLED_KEY, String(on));
  if (!ready) return;
  try {
    amplitude.setOptOut(!on);
  } catch (e) {
    console.warn("[analytics] Could not change setting", e);
  }
}

// Never put names, task titles, or anything typed by the user in here.
export function track(event: string, props?: Props) {
  if (!API_KEY) return;
  if (!ready) {
    // Not started yet: hold on to it instead of losing it.
    pending.push({ event, props });
    return;
  }
  try {
    amplitude.track(event, props);
  } catch (e) {
    console.warn("[analytics] Could not log event", e);
  }
}

// Development: sends one event right now and says what happened.
export async function sendTestEvent(): Promise<string> {
  if (!API_KEY) return "No API key found. Add it to .env and run `npx expo start -c`.";
  if (!(await isAnalyticsEnabled())) return "Analytics is switched off in Settings.";
  if (!ready) return "Still starting up. Try again in a moment.";
  try {
    await amplitude.track("Test Event", { source: "settings" }).promise;
    await amplitude.flush().promise;
    return "Sent. It can take a minute to show up in Amplitude’s User Lookup.";
  } catch (e) {
    return `Failed: ${String(e)}`;
  }
}