import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Group, Row } from "../components/ui";
import { track } from "../lib/analytics";
import { fmtDate, fmtTime } from "../lib/format";
import { EndedBy, Session, formatDuration, getSessions } from "../lib/sessions";
import { Task, completeTask, getTasks } from "../lib/tasks";
import { colors } from "../lib/theme";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const ENDED: Record<EndedBy, string> = {
  chip: "Tapped your Chip",
  emergency: "Emergency unlock",
  task: "Rolled a task",
  schedule: "Lock finished",
};

export default function Report() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // fresh = you just ended this session, so show it as the end screen.
  const { id, fresh, asked } = useLocalSearchParams<{ id?: string; fresh?: string; asked?: string }>();
  const justEnded = fresh === "1";
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [answer, setAnswer] = useState<"none" | "done" | "notyet">(asked === "1" ? "notyet" : "none");

  useEffect(() => {
    (async () => {
      const all = await getSessions();
      const found = all.find((s) => String(s.endedAt) === id) ?? all[all.length - 1] ?? null;
      setSession(found);
      // Ask about the task only right after a session ends, and only if it's still open.
      if (justEnded && found?.taskId) {
        const tasks = await getTasks();
        setTask(tasks.find((t) => t.id === found.taskId && !t.done) ?? null);
      }
      setLoaded(true);
    })();
  }, [id, justEnded]);

  const markFinished = async () => {
    if (!task) return;
    await completeTask(task.id);
    track("Task Completed");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAnswer("done");
  };

  const header = (
    <Stack.Screen
      options={{
        title: justEnded ? "Session Report" : "Report",
        headerBackVisible: !justEnded,
        gestureEnabled: !justEnded,
      }}
    />
  );

  if (!loaded) return header;
  if (!session) {
    return (
      <View style={styles.flex}>
        {header}
        <Text style={styles.empty}>No report found.</Text>
      </View>
    );
  }

  const diff = session.durationMin - session.goalMin;
  const reached = diff >= 0;
  const endedBy = ENDED[session.endedBy ?? "chip"];

  return (
    <View style={styles.flex}>
      {header}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{reached ? "Goal reached" : "Ended early"}</Text>
          <Text style={[styles.heroScore, { color: session.score >= 0 ? colors.good : colors.bad }]}>
            {signed(session.score)}
          </Text>
        </View>

        {task && answer === "none" && (
          <Group title={`Did you finish “${task.title}”?`}>
            <Row title="Yes, it’s done" onPress={markFinished} />
            <Row title="Not yet" onPress={() => setAnswer("notyet")} />
          </Group>
        )}
        {answer === "done" && <Text style={styles.finished}>Task marked as done.</Text>}

        <Group title={session.kind === "schedule" ? "Scheduled lock" : "Focus session"}>
          <Row title="Date" value={fmtDate(session.startedAt)} />
          <Row title="Started" value={fmtTime(session.startedAt)} />
          <Row title="Ended" value={fmtTime(session.endedAt)} />
          <Row title="Total time" value={formatDuration(session.durationMin)} />
          <Row title="Goal" value={formatDuration(session.goalMin)} />
          <Row
            title={reached ? "Past your goal" : "Short of your goal"}
            value={formatDuration(Math.abs(diff))}
            valueColor={reached ? colors.good : colors.bad}
          />
          <Row title="Ended by" value={endedBy} />
          {!!session.taskTitle && (
            <Row title={session.kind === "schedule" ? "Schedule" : "Task"} value={session.taskTitle} />
          )}
        </Group>
      </ScrollView>

      {justEnded && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
          <Button label="Done" onPress={() => router.replace("/")} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 8 },
  empty: { color: colors.secondary, fontSize: 16, textAlign: "center", marginTop: 80 },
  hero: { alignItems: "center", paddingTop: 24 },
  heroLabel: { color: colors.secondary, fontSize: 15, fontWeight: "600" },
  heroScore: { fontSize: 64, fontWeight: "700", marginTop: 4 },
  finished: { color: colors.good, fontSize: 16, fontWeight: "600", textAlign: "center", marginTop: 18 },
});