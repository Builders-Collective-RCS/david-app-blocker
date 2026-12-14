// Glue between the screens and the native Screen Time rules.
import { setBlocked } from "./blocking";
import { ensureLimitArmed } from "./limits";
import { syncSchedules, settleSchedules } from "./schedules";
import { shieldActive } from "./screentime";
import { getActive } from "./sessions";

// After the chosen apps change, every rule has to be registered again.
export async function refreshNativeRules() {
  try {
    await syncSchedules(); // app limits are separate and keep their own apps
  } catch (e) {
    console.warn("Could not refresh Screen Time rules", e);
  }
}

// Run when the home screen opens.
export async function reconcile() {
  try {
    await settleSchedules();
    await ensureLimitArmed();
    // A schedule or limit may have unblocked the apps during a session.
    if ((await getActive()) && !shieldActive()) await setBlocked(true);
  } catch (e) {
    console.warn("Reconcile failed", e);
  }
}