import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ActiveSession,
  Session,
  formatDuration,
  getActive,
  getSessions,
  getStats,
  minutesBetween,
} from "../lib/sessions";
import { palette } from "../lib/theme";

const THEMES = {
  active: {
    bg: palette.navy,
    ink: palette.sand,
    muted: palette.mutedBlue,
    disc: palette.navyLight,
    accent: palette.amber,
    line: "#2E5578",
  },
  idle: {
    bg: palette.sand,
    ink: palette.navy,
    muted: palette.mutedSlate,
    disc: palette.sandDark,
    accent: palette.navy,
    line: "#CFC3AB",
  },
} as const;

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

// One bar per session: up = positive score, down = negative.
function Bars({ sessions, line, muted }: { sessions: Session[]; line: string; muted: string }) {
  const recent = sessions.slice(-12);
  if (recent.length === 0) {
    return <Text style={[styles.empty, { color: muted }]}>Your sessions will show up here.</Text>;
  }
  const max = Math.max(15, ...recent.map((s) => Math.abs(s.score)));
  return (
    <View style={styles.bars}>
      {recent.map((s) => {
        const h = Math.max(4, (Math.abs(s.score) / max) * 44);
        return (
          <View key={s.endedAt} style={styles.barCol}>
            <View style={[styles.halfTop, { borderBottomColor: line }]}>
              {s.score >= 0 && <View style={[styles.bar, { height: h, backgroundColor: palette.good }]} />}
            </View>
            <View style={styles.halfBottom}>
              {s.score < 0 && <View style={[styles.bar, { height: h, backgroundColor: palette.bad }]} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function Index() {
  const router = useRouter();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [now, setNow] = useState(Date.now());

  // Reload every time the screen comes into view (after a tap, after stopping).
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem("chip:onboarded").then((v) => {
        if (!v) router.replace("/tutorial");
      });
      getActive().then(setActive);
      getSessions().then(setSessions);
    }, [router]),
  );

  // Tick once a second only while a session is running.
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const t = active ? THEMES.active : THEMES.idle;
  console.log(typeof getStats, Array.isArray(sessions), sessions);
  const stats = getStats(sessions);
  const elapsed = active ? minutesBetween(active.startedAt, now) : 0;
  const reached = active ? elapsed >= active.goalMin : false;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Text style={[styles.brand, { color: t.muted }]}>Chip</Text>
          {!active && (
            <Pressable
              onPress={() => router.push("/tutorial")}
              hitSlop={8}
              style={[styles.pill, { borderColor: t.muted }]}
            >
              <Text style={[styles.pillText, { color: t.ink }]}>Guide</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.hero}>
          <View style={[styles.disc, { backgroundColor: t.disc }]}>
            <MaterialCommunityIcons
              name={active ? "chip" : "lock-open-variant-outline"}
              size={64}
              color={t.accent}
            />
          </View>
          {active ? (
            <>
              <Text style={[styles.title, { color: t.ink }]}>{formatDuration(elapsed)}</Text>
              <Text style={[styles.sub, { color: reached ? palette.good : t.muted }]}>
                {reached
                  ? `Goal of ${formatDuration(active.goalMin)} reached. Keep going or tap your Chip.`
                  : `Goal: ${formatDuration(active.goalMin)}. Tap your Chip to stop.`}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: t.ink }]}>Ready</Text>
              <Text style={[styles.sub, { color: t.muted }]}>Tap your Chip to start a session.</Text>
            </>
          )}
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: t.ink }]}>{formatDuration(stats.total)}</Text>
            <Text style={[styles.statLabel, { color: t.muted }]}>Time saved</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: t.ink }]}>{formatDuration(stats.avg)}</Text>
            <Text style={[styles.statLabel, { color: t.muted }]}>Avg session</Text>
          </View>
          <View style={styles.stat}>
            <Text
              style={[
                styles.statValue,
                { color: stats.count === 0 ? t.ink : stats.score >= 0 ? palette.good : palette.bad },
              ]}
            >
              {stats.count === 0 ? "-" : signed(stats.score)}
            </Text>
            <Text style={[styles.statLabel, { color: t.muted }]}>Score (last 10)</Text>
          </View>
        </View>

        <Text style={[styles.section, { color: t.muted }]}>RECENT SESSIONS</Text>
        <Bars sessions={sessions} line={t.line} muted={t.muted} />

        {active ? (
          <Pressable
            onPress={() => router.push("/emergency")}
            style={[styles.button, { borderColor: palette.bad }]}
          >
            <Text style={[styles.buttonText, { color: palette.bad }]}>
              Lost your Chip? Emergency unlock
            </Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => router.push("/start")}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: t.accent, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryText, { color: t.bg }]}>Start session</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/select")}
              style={({ pressed }) => [
                styles.button,
                { borderColor: t.muted, marginTop: 12, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: t.ink }]}>Choose apps</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingHorizontal: 28, paddingBottom: 24 },
  brand: { fontSize: 17, fontWeight: "700", letterSpacing: 0.5, marginTop: 8 },
  hero: { alignItems: "center", paddingVertical: 28 },
  disc: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  title: { fontSize: 44, fontWeight: "800", letterSpacing: -1 },
  sub: { fontSize: 16, lineHeight: 22, textAlign: "center", marginTop: 8, maxWidth: 280 },
  stats: { flexDirection: "row", marginTop: 4 },
  stat: { flex: 1 },
  statValue: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  statLabel: { fontSize: 13, fontWeight: "600", marginTop: 2 },
  section: { fontSize: 12, fontWeight: "700", letterSpacing: 1, marginTop: 32, marginBottom: 12 },
  bars: { flexDirection: "row", alignItems: "center" },
  barCol: { flex: 1, marginHorizontal: 2 },
  halfTop: { height: 44, justifyContent: "flex-end", borderBottomWidth: 1 },
  halfBottom: { height: 44, justifyContent: "flex-start" },
  bar: { width: "100%", borderRadius: 3 },
  empty: { fontSize: 15 },
  button: { borderWidth: 1.5, borderRadius: 18, paddingVertical: 16, alignItems: "center", marginTop: 32 },
  buttonText: { fontSize: 17, fontWeight: "700" },
  linkBtn: { alignItems: "center", paddingVertical: 12, marginTop: 32 },
  linkText: { fontSize: 15, fontWeight: "600" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  primaryBtn: { borderRadius: 18, paddingVertical: 18, alignItems: "center", marginTop: 32 },
  primaryText: { fontSize: 17, fontWeight: "700" },
  pill: { borderWidth: 1.5, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  pillText: { fontSize: 15, fontWeight: "700" },
});