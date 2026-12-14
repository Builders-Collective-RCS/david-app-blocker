import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, ProgressBar } from "../components/ui";
import { track } from "../lib/analytics";
import { dontStopQuote, wellDoneQuote } from "../lib/quotes";
import {
  ActiveSession,
  Session,
  endSession,
  formatDuration,
  getActive,
  minutesBetween,
  scoreSession,
} from "../lib/sessions";
import { Task, completeTask, dueInfo, getTasks } from "../lib/tasks";
import { colors } from "../lib/theme";

const WAIT_SECONDS = 10; // a pause before stopping works, whether or not you hit your goal

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function Stop() {
  const router = useRouter();
  const { done } = useLocalSearchParams<{ done?: string }>();
  const endedRef = useRef(false);
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [left, setLeft] = useState(WAIT_SECONDS);
  const [task, setTask] = useState<Task | null>(null);
  const [answer, setAnswer] = useState<"none" | "done" | "notyet">("none");
  const [quoteSeed] = useState(() => ({ stop: dontStopQuote(), done: wellDoneQuote() }));

  // Load the running session and the task attached to it, if any.
  useEffect(() => {
    (async () => {
      const a = await getActive();
      setActive(a);
      if (a?.taskId) {
        const all = await getTasks();
        setTask(all.find((t) => t.id === a.taskId && !t.done) ?? null);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // After the session ends, go straight to its report.
  const showReport = (session: Session, asked: boolean) =>
    router.replace({
      pathname: "/report",
      params: { id: String(session.endedAt), fresh: "1", asked: asked ? "1" : "" },
    });

  // Coming back from the roll-a-task challenge: end the session now.
  useEffect(() => {
    if (done !== "task" || !loaded || !active || endedRef.current) return;
    endedRef.current = true;
    (async () => {
      const session = await endSession("task");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (session) showReport(session, answer !== "none");
      else router.replace("/");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, loaded, active]);

  // No session running (e.g. opened by mistake): go home.
  useEffect(() => {
    if (loaded && !active && !endedRef.current) router.replace("/");
  }, [loaded, active, router]);

  const keepGoing = () => {
    track("Stop Prompt Kept Going");
    router.replace("/");
  };

  const markFinished = async () => {
    if (!task) return;
    await completeTask(task.id);
    track("Task Completed");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAnswer("done");
  };

  const stop = async () => {
    if (left > 0 || !active) return;
    const elapsedNow = minutesBetween(active.startedAt, Date.now());

    // Before the goal, ending takes a rolled task (after the wait above).
    if (elapsedNow < active.goalMin) {
      track("Stop Early Tapped");
      return router.push({ pathname: "/challenge", params: { purpose: "end" } });
    }

    endedRef.current = true;
    const session = await endSession("chip");
    Haptics.notificationAsync(
      session && session.score >= 0
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    if (!session) return router.replace("/");
    showReport(session, answer !== "none");
  };

  if (!active) return <View style={styles.screen} />;

  const elapsed = minutesBetween(active.startedAt, now);
  const reached = elapsed >= active.goalMin;
  const waiting = left > 0;
  const preview = scoreSession(elapsed, active.goalMin);
  const info = task ? dueInfo(task) : null;
  const dueColor = info?.tone === "late" ? colors.bad : info?.tone === "soon" ? colors.warn : colors.secondary;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Reminder about the task, at the top, while the stop button waits */}
      {task && (
        <View style={[styles.reminder, { marginTop: insets.top + 12 }]}>
          <Text style={styles.reminderLabel}>You’re working on</Text>
          <Text style={styles.reminderTitle}>{task.title}</Text>
          {info && info.tone !== "none" && <Text style={[styles.reminderDue, { color: dueColor }]}>{info.text}</Text>}

          {answer === "none" && (
            <>
              <Text style={styles.reminderAsk}>Did you finish it?</Text>
              <View style={styles.reminderRow}>
                <Button label="Yes, finished" kind="tinted" onPress={markFinished} style={styles.reminderBtn} />
                <Button label="Not yet" kind="tinted" onPress={() => setAnswer("notyet")} style={styles.reminderBtn} />
              </View>
            </>
          )}
          {answer === "done" && <Text style={[styles.reminderNote, { color: colors.good }]}>Marked as done. Nice work.</Text>}
          {answer === "notyet" && <Text style={styles.reminderNote}>Still in progress. Keep going if you can.</Text>}
        </View>
      )}

      <View style={styles.center}>
        <Text style={styles.label}>
          {formatDuration(elapsed)} of {formatDuration(active.goalMin)}
        </Text>
        <Text style={styles.title}>Stop this session?</Text>
        <Text style={styles.body}>
          {reached
            ? `You’ve hit your goal. Stopping now earns ${signed(preview)}.`
            : `You’re ${formatDuration(active.goalMin - elapsed)} short of your goal. Stopping now costs ${signed(preview)}, and you’ll have to roll a task first.`}
        </Text>
        <Text style={styles.quote}>“{reached ? quoteSeed.done : quoteSeed.stop}”</Text>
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
          label={
            reached
              ? waiting
                ? `Stop session (${left})`
                : "Stop session"
              : waiting
                ? `Roll a task to stop early (${left})`
                : "Roll a task to stop early"
          }
          kind="destructive"
          disabled={waiting}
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
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 320 },
  quote: {
    color: colors.warn,
    fontSize: 17,
    lineHeight: 24,
    fontStyle: "italic",
    fontWeight: "600",
    textAlign: "center",
    marginTop: 20,
    maxWidth: 320,
  },
  progress: { alignSelf: "stretch", marginTop: 24, paddingHorizontal: 24 },

  reminder: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderCurve: "continuous",
    padding: 16,
  },
  reminderLabel: { color: colors.secondary, fontSize: 13, fontWeight: "600" },
  reminderTitle: { color: colors.label, fontSize: 20, fontWeight: "700", marginTop: 4 },
  reminderDue: { fontSize: 14, fontWeight: "600", marginTop: 3 },
  reminderAsk: { color: colors.label, fontSize: 17, marginTop: 14 },
  reminderRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  reminderBtn: { flex: 1, paddingVertical: 11 },
  reminderNote: { color: colors.secondary, fontSize: 15, marginTop: 12 },
});