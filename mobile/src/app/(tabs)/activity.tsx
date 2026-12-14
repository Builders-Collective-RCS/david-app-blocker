import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TabScreen } from "../../components/TabScreen";
import { Group, Row } from "../../components/ui";
import { Session, formatDuration, getSessions, getStats } from "../../lib/sessions";
import { Daily, computeStreak, getDaily, getStreakGoal } from "../../lib/streak";
import { colors, useHex } from "../../lib/theme";
import { comparisons, totalSavedMin } from "../../lib/timeSaved";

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

export default function Activity() {
  const router = useRouter();
  const hex = useHex();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [daily, setDaily] = useState<Daily>({});
  const [goal, setGoal] = useState(60);

  useFocusEffect(
    useCallback(() => {
      getSessions().then(setSessions);
      getDaily().then(setDaily);
      getStreakGoal().then(setGoal);
    }, []),
  );

  const stats = getStats(sessions);
  const saved = totalSavedMin(sessions);
  const lines = comparisons(saved);
  const streak = computeStreak(daily, goal);

  return (
    <TabScreen title="Activity">
      {/* Time saved, big */}
      <View style={styles.saved}>
        <Text style={styles.savedLabel}>Time saved</Text>
        <Text style={styles.savedValue}>{saved === 0 ? "0m" : formatDuration(saved)}</Text>
        <Text style={styles.savedNote}>Time your apps were blocked in sessions and locks</Text>
        {lines.length > 0 && (
          <View style={styles.compare}>
            {lines.map((l) => (
              <Text key={l} style={styles.compareText}>
                {l}
              </Text>
            ))}
            <Text style={styles.estimate}>Rough estimates, just for perspective.</Text>
          </View>
        )}
      </View>

      <Group title="Your focus">
        <Row title="Sessions" value={String(stats.count)} />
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

      <Group>
        <Row
          title={`${streak.streak}-day streak`}
          subtitle={`Best: ${streak.best} days`}
          left={<SymbolView name="flame.fill" size={24} tintColor={streak.streak > 0 ? colors.warn : hex.muted} />}
          chevron
          onPress={() => router.push("/streak")}
        />
        <Row title="Session reports" chevron onPress={() => router.push("/reports")} />
      </Group>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  saved: {
    backgroundColor: colors.hero,
    borderRadius: 20,
    borderCurve: "continuous",
    padding: 24,
    marginTop: 16,
    alignItems: "center",
  },
  savedLabel: { color: colors.onHeroMuted, fontSize: 15, fontWeight: "600" },
  savedValue: { color: colors.onHero, fontSize: 60, fontWeight: "800", marginTop: 4 },
  savedNote: { color: colors.onHeroMuted, fontSize: 13, textAlign: "center", marginTop: 2 },
  compare: { marginTop: 16, alignItems: "center", gap: 4 },
  compareText: { color: colors.heroAccent, fontSize: 15, fontWeight: "600", textAlign: "center" },
  estimate: { color: colors.onHeroMuted, fontSize: 12, marginTop: 6 },
  barsWrap: { padding: 16 },
  bars: { flexDirection: "row", alignItems: "center" },
  barCol: { flex: 1, marginHorizontal: 2 },
  halfTop: { height: 44, justifyContent: "flex-end", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  halfBottom: { height: 44, justifyContent: "flex-start" },
  bar: { width: "100%", borderRadius: 3 },
  empty: { color: colors.secondary, fontSize: 15 },
});