// Glue between the screens and the native Screen Time rules.
import { setBlocked } from "./blocking";
import { ensureLimitArmed } from "./limits";
import { syncSchedules, settleSchedules } from "./schedules";
import { shieldActive } from "./screentime";
import { getActive } from "./sessions";
import { refreshStreakWidget } from "./streak";
import { endSessionActivity, showSessionActivity } from "../widgets/NyeLiveActivity";

// After the chosen apps change, every rule has to be registered again.
export async function refreshNativeRules() {
  try {
    await syncSchedules(); // app limits are separate and keep their own apps
  } catch (e) {
    console.warn("Could not refresh Screen Time rules", e);
  }
}

// Puts the lock screen timer back in step with the session. Run whenever the
// app comes to the front, so a swiped-away card reappears.
export async function syncLiveActivity() {
  refreshStreakWidget(); // the widget needs a refresh at the same moments
  const active = await getActive();
  if (active) showSessionActivity(active.startedAt, active.goalMin);
  else endSessionActivity();
}

// Run when the home screen opens.
export async function reconcile() {
  try {
    await settleSchedules();
    await ensureLimitArmed();
    // A schedule or limit may have unblocked the apps during a session.
    const active = await getActive();
    if (active && !shieldActive()) await setBlocked(true);
    await syncLiveActivity();
  } catch (e) {
    console.warn("Reconcile failed", e);
  }
}