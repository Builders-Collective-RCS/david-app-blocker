import { Stack, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Group, Pad, ProgressBar, Row, Segmented } from "../components/ui";
import { dayKey } from "../lib/format";
import {
  Daily,
  FREEZE_EVERY,
  MAX_FREEZES,
  STREAK_GOAL_OPTIONS,
  computeStreak,
  getDaily,
  getStreakGoal,
  setStreakGoal,
} from "../lib/streak";
import { colors, useHex } from "../lib/theme";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export default function Streak() {
  const hex = useHex();
  const [daily, setDaily] = useState<Daily>({});
  const [goal, setGoal] = useState(60);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useFocusEffect(
    useCallback(() => {
      getDaily().then(setDaily);
      getStreakGoal().then(setGoal);
    }, []),
  );

  const info = useMemo(() => computeStreak(daily, goal), [daily, goal]);

  const changeGoal = (g: number) => {
    setGoal(g);
    setStreakGoal(g);
  };

  // Cells for the month grid: blanks before the 1st, then each day.
  const cells = useMemo(() => {
    const first = month.getDay();
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array.from({ length: first }, () => null),
      ...Array.from({ length: count }, (_, i) => i + 1),
    ];
  }, [month]);

  const todayKey = dayKey(Date.now());
  const title = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: "Streak" }} />

      <View style={styles.hero}>
        <SymbolView name="flame.fill" size={44} tintColor={info.streak > 0 ? colors.warn : hex.muted} />
        <Text style={styles.heroNum}>{info.streak}</Text>
        <Text style={styles.heroSub}>day streak</Text>
      </View>

      <Group
        title="Today"
        footer={
          info.todayDone
            ? "Today counts. Your streak is safe."
            : `Hold ${goal} minutes today to keep your streak going. Every minute of a session or scheduled lock counts.`
        }
      >
        <Pad>
          <Text style={styles.todayText}>
            {info.todayMin} of {goal} min
          </Text>
          <View style={{ marginTop: 10 }}>
            <ProgressBar
              fraction={info.todayMin / goal}
              color={info.todayDone ? colors.good : colors.accent}
              track={colors.fill}
            />
          </View>
        </Pad>
      </Group>

      <Group
        title="Freezes"
        footer={`A freeze saves your streak on a day you miss. You get one to start and earn one every ${FREEZE_EVERY} days, up to ${MAX_FREEZES}.`}
      >
        <Row
          title="Freezes available"
          value={`${info.freezes} of ${MAX_FREEZES}`}
          left={<SymbolView name="snowflake" size={20} tintColor={colors.accent} />}
        />
        <Row title="Best streak" value={`${info.best} days`} />
      </Group>

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <Pressable onPress={() => shift(-1)} hitSlop={12}>
            <SymbolView name="chevron.left" size={18} tintColor={hex.accent} />
          </Pressable>
          <Text style={styles.monthTitle}>{title}</Text>
          <Pressable onPress={() => shift(1)} hitSlop={12}>
            <SymbolView name="chevron.right" size={18} tintColor={hex.accent} />
          </Pressable>
        </View>
        <View style={styles.grid}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={[styles.cell, styles.weekday]}>
              {w}
            </Text>
          ))}
          {cells.map((n, i) => {
            if (n === null) return <View key={`b${i}`} style={styles.cell} />;
            const key = dayKey(new Date(month.getFullYear(), month.getMonth(), n, 12).getTime());
            const state = info.days[key];
            const isToday = key === todayKey;
            return (
              <View key={key} style={styles.cell}>
                <View
                  style={[
                    styles.dayDot,
                    state === "done" && { backgroundColor: colors.accent },
                    state === "frozen" && { backgroundColor: colors.fill },
                    isToday && { borderWidth: 2, borderColor: colors.warn },
                  ]}
                >
                  {state === "frozen" ? (
                    <SymbolView name="snowflake" size={14} tintColor={colors.accent} />
                  ) : (
                    <Text style={[styles.dayNum, state === "done" && { color: colors.onAccent }]}>{n}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <Group title="Daily goal" footer="Changing this changes how past days are counted too.">
        <Pad>
          <Segmented
            options={STREAK_GOAL_OPTIONS.map((m) => ({ label: m === 60 ? "1 hour" : m === 90 ? "1.5 hours" : `${m} min`, value: m }))}
            value={goal}
            onChange={changeGoal}
          />
        </Pad>
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  hero: { alignItems: "center", paddingTop: 16 },
  heroNum: { color: colors.label, fontSize: 64, fontWeight: "800", marginTop: 4 },
  heroSub: { color: colors.secondary, fontSize: 16, fontWeight: "600" },
  todayText: { color: colors.label, fontSize: 17, fontWeight: "600" },
  calendar: { marginTop: 24, backgroundColor: colors.card, borderRadius: 16, borderCurve: "continuous", padding: 14 },
  monthRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  monthTitle: { color: colors.label, fontSize: 17, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 4 },
  weekday: { color: colors.secondary, fontSize: 13, fontWeight: "600" },
  dayDot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dayNum: { color: colors.label, fontSize: 15 },
});
