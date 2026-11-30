// UPDATED: src/app/index.tsx (replace the whole file)
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Group, ProgressBar, Row } from "../components/ui";
import {
  ActiveSession,
  Session,
  formatDuration,
  getActive,
  getSessions,
  getStats,
  minutesBetween,
} from "../lib/sessions";
import { Task, URGENT_MS, formatCountdown, getTasks, nextDeadlineTask } from "../lib/tasks";
import { colors, useHex } from "../lib/theme";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

// One bar per session: up = positive score, down = negative.
function Bars({ sessions }: { sessions: Session[] }) {
  const recent = sessions.slice(-12);
  if (recent.length === 0) {
    return <Text style={styles.empty}>Your sessions will show up here.</Text>;
  }
  const max = Math.max(30, ...recent.map((s) => Math.abs(s.score)));
  return (
    <View style={styles.bars}>
      {recent.map((s) => {
        const h = Math.max(4, (Math.abs(s.score) / max) * 44);
        return (
          <View key={s.endedAt} style={styles.barCol}>
            <View style={styles.halfTop}>
              {s.score >= 0 && <View style={[styles.bar, { height: h, backgroundColor: colors.good }]} />}
            </View>
            <View style={styles.halfBottom}>
              {s.score < 0 && <View style={[styles.bar, { height: h, backgroundColor: colors.bad }]} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function Index() {
  const router = useRouter();
  const hex = useHex();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [now, setNow] = useState(Date.now());

  // Reload every time the screen comes into view (after a tap, after stopping).
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem("chip:onboarded").then((v) => {
        if (!v) router.replace("/tutorial");
      });
      getActive().then(setActive);
      getSessions().then(setSessions);
      getTasks().then(setTasks);
    }, [router]),
  );

  // Tick every second during a session, every 30 seconds otherwise.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), active ? 1000 : 30000);
    return () => clearInterval(id);
  }, [active]);

  const stats = getStats(sessions);
  const elapsed = active ? minutesBetween(active.startedAt, now) : 0;
  const reached = active ? elapsed >= active.goalMin : false;

  const next = nextDeadlineTask(tasks);
  const left = next ? (next.deadline as number) - now : 0;
  const dueColor = left <= 0 ? colors.bad : left <= URGENT_MS ? colors.warn : colors.secondary;

  return (
    <>
      <Stack.Screen
        options={{
          title: "Chip",
          headerLargeTitle: true,
          headerRight: () => (
            <Pressable onPress={() => router.push("/settings" as any)} hitSlop={12}>
              <SymbolView name="gearshape" size={22} tintColor={hex.accent} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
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

        <Group title="Your focus">
          <Row title="Time saved" value={formatDuration(stats.total)} />
          <Row title="Average session" value={formatDuration(stats.avg)} />
          <Row
            title="Score (last 10)"
            value={stats.count === 0 ? "None yet" : signed(stats.score)}
            valueColor={stats.count === 0 ? colors.secondary : stats.score >= 0 ? colors.good : colors.bad}
          />
        </Group>

        <Group title="Recent sessions">
          <View style={styles.barsWrap}>
            <Bars sessions={sessions} />
          </View>
        </Group>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  hero: {
    borderRadius: 20,
    borderCurve: "continuous",
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  heroTitle: { fontSize: 48, fontWeight: "700", marginTop: 10 },
  heroSub: { fontSize: 15, lineHeight: 21, textAlign: "center", marginTop: 6, maxWidth: 290 },
  progress: { alignSelf: "stretch", marginTop: 18 },
  cta: { marginTop: 16 },
  barsWrap: { padding: 16 },
  bars: { flexDirection: "row", alignItems: "center" },
  barCol: { flex: 1, marginHorizontal: 2 },
  halfTop: { height: 44, justifyContent: "flex-end", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  halfBottom: { height: 44, justifyContent: "flex-start" },
  bar: { width: "100%", borderRadius: 3 },
  empty: { color: colors.secondary, fontSize: 15 },
});