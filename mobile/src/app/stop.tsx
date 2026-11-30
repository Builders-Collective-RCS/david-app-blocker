// UPDATED: src/app/stop.tsx (replace the whole file)
import * as Haptics from "expo-haptics";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Group, ProgressBar, Row } from "../components/ui";
import { track } from "../lib/analytics";
import {
  ActiveSession,
  Session,
  endSession,
  formatDuration,
  getActive,
  minutesBetween,
  scoreSession,
} from "../lib/sessions";
import { Task, completeTask, getTasks } from "../lib/tasks";
import { colors } from "../lib/theme";

const WAIT_SECONDS = 10; // pause before "Stop" works

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function Stop() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [left, setLeft] = useState(WAIT_SECONDS);
  const [result, setResult] = useState<Session | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [answered, setAnswered] = useState(false);
  const [finished, setFinished] = useState(false);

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

  const keepGoing = () => {
    track("Stop Prompt Kept Going");
    router.replace("/");
  };

  const stop = async () => {
    if (left > 0) return;
    const session = await endSession("chip");
    Haptics.notificationAsync(
      session && session.score >= 0
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    if (!session) return router.replace("/");

    if (session.taskId) {
      const all = await getTasks();
      setTask(all.find((t) => t.id === session.taskId && !t.done) ?? null);
    }
    setResult(session);
  };

  const finishTask = async () => {
    if (task) {
      await completeTask(task.id);
      track("Task Completed");
    }
    setFinished(true);
    setAnswered(true);
  };

  // After stopping: show how the session scored.
  if (result) {
    const good = result.score >= 0;
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.label}>Session ended</Text>
          <Text style={[styles.score, { color: good ? colors.good : colors.bad }]}>{signed(result.score)}</Text>
          <Text style={styles.body}>
            You focused for {formatDuration(result.durationMin)}. Your goal was {formatDuration(result.goalMin)}.
          </Text>

          {task && !answered && (
            <Group style={styles.ask} title={`Did you finish “${task.title}”?`}>
              <Row title="Yes, it’s done" onPress={finishTask} />
              <Row title="Not yet" onPress={() => setAnswered(true)} />
            </Group>
          )}
          {finished && <Text style={styles.finished}>Task marked as done.</Text>}
        </View>
        <View style={{ paddingBottom: insets.bottom + 8 }}>
          <Button label="Done" onPress={() => router.replace("/")} />
        </View>
      </View>
    );
  }

  if (!active) return <View style={styles.screen} />;

  const elapsed = minutesBetween(active.startedAt, now);
  const preview = scoreSession(elapsed, active.goalMin);
  const reached = elapsed >= active.goalMin;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.center}>
        <Text style={styles.label}>
          {formatDuration(elapsed)} of {formatDuration(active.goalMin)}
        </Text>
        <Text style={styles.title}>Stop this session?</Text>
        <Text style={styles.body}>
          {reached
            ? `You’ve hit your goal. Stopping now earns ${signed(preview)}.`
            : `You’re ${formatDuration(active.goalMin - elapsed)} short of your goal. Stopping now costs ${signed(preview)}.`}
        </Text>
        <View style={styles.progress}>
          <ProgressBar
            fraction={elapsed / active.goalMin}
            color={reached ? colors.good : colors.accent}
            track={colors.fill}
          />
        </View>
      </View>

      <View style={{ paddingBottom: insets.bottom + 8 }}>
        <Button label="Keep going" onPress={keepGoing} />
        <Button
          label={left > 0 ? `Stop session (${left})` : "Stop session"}
          kind="destructive"
          disabled={left > 0}
          onPress={stop}
          style={{ marginTop: 10 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { color: colors.secondary, fontSize: 15, fontWeight: "600", marginBottom: 10 },
  title: { color: colors.label, fontSize: 30, fontWeight: "700", textAlign: "center" },
  score: { fontSize: 72, fontWeight: "700" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 320 },
  progress: { alignSelf: "stretch", marginTop: 24, paddingHorizontal: 24 },
  ask: { alignSelf: "stretch", marginTop: 28 },
  finished: { color: colors.good, fontSize: 16, fontWeight: "600", marginTop: 22 },
});