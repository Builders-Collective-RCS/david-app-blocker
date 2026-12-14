import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TabScreen } from "../../components/TabScreen";
import { Button, Group, ProgressBar, Row } from "../../components/ui";
import { fmtClock } from "../../lib/format";
import { getAppLimits, limitEnabled } from "../../lib/limits";
import { dailyQuote } from "../../lib/quotes";
import { reconcile } from "../../lib/rules";
import { shieldActive } from "../../lib/screentime";
import { Occurrence, activeScheduleNow } from "../../lib/schedules";
import { ActiveSession, formatDuration, getActive, minutesBetween } from "../../lib/sessions";
import { Daily, computeStreak, getDaily, getStreakGoal } from "../../lib/streak";
import { Task, URGENT_MS, formatCountdown, getTasks, nextDeadlineTask } from "../../lib/tasks";
import { colors, useHex } from "../../lib/theme";

export default function Home() {
  const router = useRouter();
  const hex = useHex();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [now, setNow] = useState(Date.now());
  const [daily, setDaily] = useState<Daily>({});
  const [goal, setGoal] = useState(60);
  const [lock, setLock] = useState<Occurrence | null>(null);
  const [limitLocked, setLimitLocked] = useState(false);

  // Reload every time the screen comes into view (after a tap, after stopping).
  useFocusEffect(
    useCallback(() => {
      // First launch: walk through the full tour.
      AsyncStorage.getItem("chip:onboarded").then((v) => {
        if (!v) router.replace("/tutorial");
      });
      (async () => {
        await reconcile(); // finish off scheduled locks, re-arm the app limits
        const [a, t, d, g, l, lim, limOn] = await Promise.all([
          getActive(),
          getTasks(),
          getDaily(),
          getStreakGoal(),
          activeScheduleNow(),
          getAppLimits(),
          limitEnabled(),
        ]);
        setLimitLocked(limOn && lim.length > 0 && !a && !l && shieldActive());
        setActive(a);
        setTasks(t);
        setDaily(d);
        setGoal(g);
        setLock(l);
      })();
    }, [router]),
  );

  // Tick every second during a session, every 30 seconds otherwise.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), active ? 1000 : 30000);
    return () => clearInterval(id);
  }, [active]);

  const streak = computeStreak(daily, goal, now);
  const elapsed = active ? minutesBetween(active.startedAt, now) : 0;
  const reached = active ? elapsed >= active.goalMin : false;

  const next = nextDeadlineTask(tasks);
  const left = next ? (next.deadline as number) - now : 0;
  const dueColor = left <= 0 ? colors.bad : left <= URGENT_MS ? colors.warn : colors.secondary;

  return (
    <TabScreen title="Chip">
      {/* Status card */}
      <View style={[styles.hero, { backgroundColor: active ? colors.hero : colors.card }]}>
        <SymbolView
          name={active ? "lock.fill" : "lock.open"}
          size={40}
          tintColor={active ? colors.heroAccent : hex.accent}
        />
        <Text style={[styles.heroTitle, { color: active ? colors.onHero : colors.label }]}>
          {active ? formatDuration(elapsed) : "Ready"}
        </Text>
        <Text
          style={[
            styles.heroSub,
            { color: active ? (reached ? colors.good : colors.onHeroMuted) : colors.secondary },
          ]}
        >
          {active
            ? reached
              ? `Goal of ${formatDuration(active.goalMin)} reached. Keep going or tap your Chip.`
              : `Goal: ${formatDuration(active.goalMin)}. Tap your Chip to stop.`
            : "Tap your Chip or start a session."}
        </Text>
        {active && (
          <View style={styles.progress}>
            <ProgressBar
              fraction={elapsed / active.goalMin}
              color={reached ? colors.good : colors.heroAccent}
              track="rgba(255,255,255,0.18)"
            />
          </View>
        )}
      </View>

      <View style={styles.cta}>
        {active ? (
          <Button
            label="Lost your Chip? Emergency unlock"
            kind="destructive"
            onPress={() => router.push("/emergency")}
          />
        ) : (
          <Button label="Start session" onPress={() => router.push("/start")} />
        )}
      </View>

      {/* Daily motivation */}
      <View style={styles.quote}>
        <Text style={styles.quoteText}>“{dailyQuote(now)}”</Text>
      </View>

      {/* A scheduled lock is running: ending it early takes a rolled task */}
      {lock && !active && (
        <Group title="Scheduled lock">
          <Row
            title={lock.schedule.name}
            subtitle={`Until ${fmtClock(lock.schedule.endMin)}`}
            value="End early"
            valueColor={colors.bad}
            onPress={() => router.push({ pathname: "/challenge", params: { purpose: "schedule" } })}
          />
        </Group>
      )}

      {/* An app limit locked something: one roll unlocks every limited app */}
      {limitLocked && !active && !lock && (
        <View style={[styles.lockBox, { backgroundColor: colors.card }]}>
          <SymbolView name="lock.fill" size={28} tintColor={colors.bad} />
          <Text style={styles.lockTitle}>Apps are locked</Text>
          <Text style={styles.lockBody}>
            You hit an app limit. Wait 30 minutes, or roll a task to unlock all your limited apps now.
          </Text>
          <Button
            label="Roll to unlock"
            onPress={() => router.push({ pathname: "/challenge", params: { purpose: "limit" } })}
          />
        </View>
      )}

      <Group title="Streak">
        <Row
          title={`${streak.streak} day${streak.streak === 1 ? "" : "s"}`}
          subtitle={streak.todayDone ? "Today is done" : `${streak.todayMin} of ${goal} min today`}
          value={`${streak.freezes} freeze${streak.freezes === 1 ? "" : "s"}`}
          left={<SymbolView name="flame.fill" size={24} tintColor={streak.streak > 0 ? colors.warn : hex.muted} />}
          chevron
          onPress={() => router.push("/streak")}
        />
        <View style={styles.streakBar}>
          <ProgressBar
            fraction={streak.todayMin / goal}
            color={streak.todayDone ? colors.good : colors.accent}
            track={colors.fill}
          />
        </View>
      </Group>

      {next && (
        <Group title="Up next">
          <Row
            title={next.title}
            value={left <= 0 ? "Overdue" : `Due in ${formatCountdown(left)}`}
            valueColor={dueColor}
            chevron={!active}
            onPress={active ? undefined : () => router.push("/start")}
          />
        </Group>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  lockBox: { borderRadius: 20, borderCurve: "continuous", padding: 20, marginHorizontal: 16, marginTop: 16, alignItems: "center", gap: 8 },
  lockTitle: { color: colors.label, fontSize: 22, fontWeight: "700" },
  lockBody: { color: colors.secondary, fontSize: 15, lineHeight: 21, textAlign: "center", marginBottom: 8 },
  hero: {
    borderRadius: 20,
    borderCurve: "continuous",
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  heroTitle: { fontSize: 48, fontWeight: "700", marginTop: 10 },
  heroSub: { fontSize: 15, lineHeight: 21, textAlign: "center", marginTop: 6, maxWidth: 290 },
  progress: { alignSelf: "stretch", marginTop: 18 },
  cta: { marginTop: 16 },
  quote: { marginTop: 22, paddingHorizontal: 12 },
  quoteText: { color: colors.secondary, fontSize: 17, lineHeight: 24, fontStyle: "italic", textAlign: "center" },
  streakBar: { paddingHorizontal: 16, paddingBottom: 14 },
});