import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ActiveSession,
  Session,
  endSession,
  formatDuration,
  getActive,
  minutesBetween,
  scoreSession,
} from "../lib/sessions";
import { palette } from "../lib/theme";

const WAIT_SECONDS = 10; // pause before "Stop" works

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function Stop() {
  const router = useRouter();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [left, setLeft] = useState(WAIT_SECONDS);
  const [result, setResult] = useState<Session | null>(null);

  useEffect(() => {
    getActive().then((a) => {
      setActive(a);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // No session running (e.g. opened by mistake): go home.
  useEffect(() => {
    if (loaded && !active && !result) router.replace("/");
  }, [loaded, active, result, router]);

  const stop = async () => {
    if (left > 0) return;
    const session = await endSession();
    Haptics.notificationAsync(
      session && session.score >= 0
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    if (session) setResult(session);
    else router.replace("/");
  };

  // After stopping: show how the session scored.
  if (result) {
    const good = result.score >= 0;
    return (
      <SafeAreaView style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.label}>Session ended</Text>
          <Text style={[styles.score, { color: good ? palette.good : palette.bad }]}>
            {signed(result.score)}
          </Text>
          <Text style={styles.body}>
            You focused for {formatDuration(result.durationMin)}. Your goal was{" "}
            {formatDuration(result.goalMin)}.
          </Text>
        </View>
        <Pressable onPress={() => router.replace("/")} style={styles.primary}>
          <Text style={styles.primaryText}>Done</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!active) return <SafeAreaView style={styles.screen} />;

  const elapsed = minutesBetween(active.startedAt, now);
  const preview = scoreSession(elapsed, active.goalMin);
  const reached = elapsed >= active.goalMin;

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.center}>
        <Text style={styles.label}>
          {formatDuration(elapsed)} of {formatDuration(active.goalMin)}
        </Text>
        <Text style={styles.title}>Stop this session?</Text>
        <Text style={styles.body}>
          {reached
            ? `You've hit your goal. Stopping now earns ${signed(preview)}.`
            : `You're ${formatDuration(active.goalMin - elapsed)} short of your goal. Stopping now costs ${signed(preview)}.`}
        </Text>
      </View>

      <Pressable onPress={() => router.replace("/")} style={styles.primary}>
        <Text style={styles.primaryText}>Keep going</Text>
      </Pressable>
      <Pressable
        onPress={stop}
        disabled={left > 0}
        style={[styles.secondary, { opacity: left > 0 ? 0.45 : 1 }]}
      >
        <Text style={styles.secondaryText}>
          {left > 0 ? `Stop (${left})` : "Stop session"}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.navy, paddingHorizontal: 28, paddingBottom: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { color: palette.mutedBlue, fontSize: 16, fontWeight: "700", letterSpacing: 0.4, marginBottom: 14 },
  title: { color: palette.sand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8, textAlign: "center" },
  score: { fontSize: 72, fontWeight: "800", letterSpacing: -2 },
  body: { color: palette.mutedBlue, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 300 },
  primary: { backgroundColor: palette.amber, borderRadius: 18, paddingVertical: 18, alignItems: "center" },
  primaryText: { color: palette.navy, fontSize: 17, fontWeight: "700" },
  secondary: { paddingVertical: 18, alignItems: "center", marginTop: 8 },
  secondaryText: { color: palette.sand, fontSize: 17, fontWeight: "600" },
});