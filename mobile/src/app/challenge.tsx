// Roll a task to get out early. Used for three things:
//   purpose=end       ending a focus session before its goal
//   purpose=schedule  ending a scheduled lock early
//   purpose=limit     getting back in after the daily limit
//
// You get ONE roll per attempt. The moment you tap Roll it is used up: if you
// leave this screen (back button, closing the app) you can't roll again until
// your goal time, the lock's end, or the cooldown is over. The emergency
// unlock is the only other way out.
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChallengeRunner } from "../components/ChallengeRunner";
import { Roller } from "../components/Roller";
import { Button } from "../components/ui";
import { track } from "../lib/analytics";
import {
  ChallengeId,
  ChallengeItem,
  Level,
  challengeTitle,
  getRollable,
  guiltLine,
  levelFor,
  pickChallenge,
} from "../lib/challenges";
import { COOLDOWN_MIN, getAppLimits, liftAllLimits, liftAppLimit } from "../lib/limits";
import { lockRoll, rollLockedUntil } from "../lib/rollLock";
import { activeScheduleNow, endScheduledLockEarly } from "../lib/schedules";
import { getActive, minutesBetween } from "../lib/sessions";
import { colors } from "../lib/theme";

type Purpose = "end" | "schedule" | "limit";
type Step = "intro" | "rolling" | "landed" | "doing" | "locked";

type Ctx = {
  items: ChallengeItem[];
  winner: ChallengeId;
  level: Level;
  lockKey: string;
  lockUntil: number | null; // when a used-up roll lets you roll again (null = set when you roll)
  lockedUntil: number | null; // set if you already rolled and left
  guilt: string;
  appId?: string;
  appName?: string;
};

const COPY: Record<Purpose, { title: string; body: string }> = {
  end: {
    title: "Ending early costs a task",
    body: "You haven’t hit your goal yet. You get one roll, so make it count.",
  },
  schedule: {
    title: "This lock is scheduled",
    body: "Roll to see what you have to do to end it early. You only get one roll.",
  },
  limit: {
    title: "App limit reached",
    body: "Wait 30 minutes, or roll a task to get your apps back now. You only get one roll.",
  },
};

function minutesUntil(ts: number) {
  return Math.max(1, Math.ceil((ts - Date.now()) / 60000));
}

export default function Challenge() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ purpose?: string; app?: string }>();
  const purpose: Purpose = params.purpose === "schedule" || params.purpose === "limit" ? params.purpose : "end";

  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [step, setStep] = useState<Step>("intro");

  // Work out what this attempt is, and whether the roll is already used up.
  useEffect(() => {
    (async () => {
      const items = await getRollable();
      let lockKey = "limit";
      let appId: string | undefined;
      let appName: string | undefined;
      let lockUntil: number | null = null;
      let level: Level = 2;
      let guilt = "";

      if (purpose === "end") {
        const active = await getActive();
        if (!active) return router.replace("/");
        const done = minutesBetween(active.startedAt, Date.now());
        const shortMin = Math.max(0, active.goalMin - done);
        lockKey = `end@${active.startedAt}`;
        lockUntil = active.startedAt + active.goalMin * 60000;
        level = levelFor(shortMin / active.goalMin);
        guilt = guiltLine(shortMin, active.goalMin);
      } else if (purpose === "schedule") {
        const occ = await activeScheduleNow();
        if (!occ) return router.replace("/");
        lockKey = `sched@${occ.key}`;
        lockUntil = occ.endTs;
      }

      if (purpose === "limit") {
        if (params.app) {
          const app = (await getAppLimits()).find((a) => a.id === params.app);
          if (!app) return router.replace("/");
          appId = app.id;
          appName = app.name;
          lockKey = `limit@${app.id}`;
        } else {
          lockKey = "limit@all"; // unlocks every limited app
        }
      }

      const lockedUntil = await rollLockedUntil(lockKey);
      setCtx({ items, winner: pickChallenge(items), level, lockKey, lockUntil, lockedUntil, guilt, appId, appName });
      setStep(lockedUntil ? "locked" : "intro");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roll = async () => {
    if (!ctx) return;
    // Use the roll up right now, before anything is shown.
    const until = ctx.lockUntil ?? Date.now() + COOLDOWN_MIN * 60000;
    await lockRoll(ctx.lockKey, until);
    track("Challenge Rolled", { purpose, challenge: ctx.winner, level: ctx.level });
    setStep("rolling");
  };

  const finish = async () => {
    if (!ctx) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    track("Challenge Completed", { purpose, challenge: ctx.winner, level: ctx.level });
    if (purpose === "end") return router.replace({ pathname: "/stop", params: { done: "task" } });
    if (purpose === "schedule") await endScheduledLockEarly();
    else if (ctx.appId) await liftAppLimit(ctx.appId);
    else await liftAllLimits();
    router.replace("/");
  };

  if (!ctx) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "", headerBackTitle: "Back", headerShadowVisible: false }} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 8 }]}>
      <Stack.Screen options={{ title: "", headerBackTitle: "Back", headerShadowVisible: false }} />

      {step === "locked" && (
        <>
          <View style={styles.center}>
            <Text style={styles.title}>No more rolls</Text>
            {purpose === "limit" ? (
              <Text style={styles.body}>
                You already used your roll. {ctx.appName ?? "Your locked apps"} unlock{ctx.appName ? "s" : ""} on its own in about{" "}
                {minutesUntil(ctx.lockedUntil ?? Date.now())} minutes.
              </Text>
            ) : (
              <Text style={styles.body}>
                You rolled and walked away, so you can’t roll again this time.{" "}
                {purpose === "end"
                  ? `Keep going for about ${minutesUntil(ctx.lockedUntil ?? Date.now())} more minutes to reach your goal, or use your emergency unlock.`
                  : `The lock ends in about ${minutesUntil(ctx.lockedUntil ?? Date.now())} minutes, or you can use your emergency unlock.`}
              </Text>
            )}
          </View>
          {purpose !== "limit" && (
            <Button label="Emergency unlock" kind="destructive" onPress={() => router.replace("/emergency")} />
          )}
          <Button label="Keep going" kind="plain" onPress={() => router.back()} style={styles.gap} />
        </>
      )}

      {step === "intro" && (
        <>
          <View style={styles.center}>
            <Text style={styles.title}>{purpose === "limit" ? (ctx.appName ? `${ctx.appName} is locked` : "Apps are locked") : COPY[purpose].title}</Text>
            <Text style={styles.body}>{COPY[purpose].body}</Text>
            {!!ctx.guilt && <Text style={styles.guilt}>{ctx.guilt}</Text>}
          </View>
          <Button label="Roll" onPress={roll} />
          <Button label="Never mind" kind="plain" onPress={() => router.back()} style={styles.gap} />
        </>
      )}

      {step === "rolling" && (
        <View style={styles.center}>
          <Roller choices={ctx.items} winner={ctx.winner} onDone={() => setStep("landed")} />
        </View>
      )}

      {step === "landed" && (
        <>
          <View style={styles.center}>
            <Text style={styles.label}>You rolled</Text>
            <Text style={styles.title}>{challengeTitle(ctx.winner)}</Text>
            <Text style={styles.body}>
              Finish it to get out. There’s no re-roll. If you leave now, you can’t roll again until your goal time is
              up, or you use your emergency unlock.
            </Text>
          </View>
          <Button label="Start" onPress={() => setStep("doing")} />
        </>
      )}

      {step === "doing" && (
        <View style={styles.doing}>
          <Text style={styles.label}>{challengeTitle(ctx.winner)}</Text>
          <ChallengeRunner id={ctx.winner} level={ctx.level} onComplete={finish} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  doing: { flex: 1, alignItems: "center", paddingTop: 8 },
  label: { color: colors.secondary, fontSize: 15, fontWeight: "600", marginBottom: 10 },
  title: { color: colors.label, fontSize: 30, fontWeight: "700", textAlign: "center" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 320 },
  guilt: { color: colors.warn, fontSize: 17, lineHeight: 24, fontWeight: "600", textAlign: "center", marginTop: 22, maxWidth: 320 },
  gap: { marginTop: 6 },
});