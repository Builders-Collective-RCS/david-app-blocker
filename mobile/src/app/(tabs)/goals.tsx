import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Switch, Text } from "react-native";
import { TabScreen } from "../../components/TabScreen";
import { Group, Pad, Row, Segmented } from "../../components/ui";
import { getSelection } from "../../lib/blocking";
import {
  AppLimit,
  LIMIT_MIN,
  MAX_LIMIT_APPS,
  WARN_MIN,
  getAppLimits,
  limitEnabled,
  removeAppLimit,
  setLimitEnabled,
} from "../../lib/limits";
import { ensureNotificationPermission } from "../../lib/notifications";
import { getSchedules } from "../../lib/schedules";
import { STREAK_GOAL_OPTIONS, getStreakGoal, setStreakGoal } from "../../lib/streak";
import { colors } from "../../lib/theme";

const goalLabel = (m: number) => (m === 60 ? "1 hour" : m === 90 ? "1.5 hours" : `${m} min`);

export default function Goals() {
  const router = useRouter();
  const [goal, setGoal] = useState(60);
  const [hasApps, setHasApps] = useState(false);
  const [scheduleCount, setScheduleCount] = useState(0);
  const [limitOn, setLimitOn] = useState(false);
  const [apps, setApps] = useState<AppLimit[]>([]);

  const load = useCallback(() => {
    getStreakGoal().then(setGoal);
    getSelection().then((t) => setHasApps(!!t));
    getSchedules().then((s) => setScheduleCount(s.length));
    limitEnabled().then(setLimitOn);
    getAppLimits().then(setApps);
  }, []);
  useFocusEffect(load);

  const changeGoal = (g: number) => {
    setGoal(g);
    setStreakGoal(g);
  };

  const toggleLimit = async (on: boolean) => {
    setLimitOn(on);
    if (on) await ensureNotificationPermission(); // for the 30 minute heads-up
    try {
      await setLimitEnabled(on);
    } catch (e) {
      console.warn("Could not change app limits", e);
    }
  };

  const appOptions = (app: AppLimit) =>
    Alert.alert(app.name, `Warning at ${WARN_MIN} minutes, 30-minute lock at ${LIMIT_MIN} minutes.`, [
      {
        text: "Roll a task to unlock now",
        onPress: () => router.push({ pathname: "/challenge", params: { purpose: "limit", app: app.id } }),
      },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeAppLimit(app.id);
          load();
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);

  return (
    <TabScreen title="Goals">
      <Group
        title="Daily goal"
        footer="Hold your apps blocked this long each day to keep your streak. Sessions and scheduled locks both count."
      >
        <Pad>
          <Segmented
            options={STREAK_GOAL_OPTIONS.map((m) => ({ label: goalLabel(m), value: m }))}
            value={goal}
            onChange={changeGoal}
          />
        </Pad>
      </Group>

      <Group
        title="Blocking"
        footer="The apps your Chip locks in sessions and scheduled locks. Pick as many as you like."
      >
        <Row title="Apps to block" value={hasApps ? "Chosen" : "None"} chevron onPress={() => router.push("/select")} />
        <Row
          title="Schedules"
          value={scheduleCount === 0 ? "None" : String(scheduleCount)}
          chevron
          onPress={() => router.push("/schedules")}
        />
      </Group>

      <Group
        title="App limits"
        footer={`Separate from the list above. Add apps one at a time (up to ${MAX_LIMIT_APPS}). Each gets a notification after ${WARN_MIN} minutes of use, then just that app locks for 30 minutes at ${LIMIT_MIN} minutes. Use counts from when you add it, and it’s total use across the day, not minutes in a row.`}
      >
        <Row title="Limit individual apps" right={<Switch value={limitOn} onValueChange={toggleLimit} />} />
        {apps.map((a) => (
          <Row
            key={a.id}
            title={a.name}
            subtitle={`${WARN_MIN} min warning · ${LIMIT_MIN} min lock`}
            chevron
            onPress={() => appOptions(a)}
          />
        ))}
        <Row
          title={apps.length >= MAX_LIMIT_APPS ? `Limit reached (${MAX_LIMIT_APPS} of ${MAX_LIMIT_APPS})` : "Add an app"}
          value={apps.length >= MAX_LIMIT_APPS ? undefined : `${apps.length} of ${MAX_LIMIT_APPS}`}
          chevron={apps.length < MAX_LIMIT_APPS}
          onPress={apps.length >= MAX_LIMIT_APPS ? undefined : () => router.push("/add-limit")}
        />
      </Group>
      {apps.length === 0 && <Text style={styles.hint}>Tap “Add an app” to limit your first one.</Text>}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.secondary, fontSize: 13, marginHorizontal: 16, marginTop: 10 },
});