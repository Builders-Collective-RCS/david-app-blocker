// UPDATED: src/app/start.tsx (replace the whole file)
import { DatePicker, Host } from "@expo/ui/swift-ui";
import { datePickerStyle } from "@expo/ui/swift-ui/modifiers";
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Group, Pad, Row, Segmented } from "../components/ui";
import { track } from "../lib/analytics";
import { screenTimeDenied } from "../lib/blocking";
import { ensureNotificationPermission } from "../lib/notifications";
import { startQuote } from "../lib/quotes";
import { GOAL_OPTIONS, formatDuration, startSession } from "../lib/sessions";
import { Task, addTask, completeTask, deleteTask, dueInfo, getTasks, orderTasks } from "../lib/tasks";
import { colors, useHex } from "../lib/theme";

// A 1-minute goal shows up only in development builds, for quick testing.
const OPTIONS = (__DEV__ ? [1, ...GOAL_OPTIONS] : GOAL_OPTIONS).map((m) => ({
  label: m === 60 ? "1 hour" : m === 120 ? "2 hours" : `${m} min`,
  value: m,
}));

export default function Start() {
  const router = useRouter();
  const hex = useHex();
  const insets = useSafeAreaInsets();
  const { source } = useLocalSearchParams<{ source?: string }>();

  const [goal, setGoal] = useState(30);
  const [quote] = useState(() => startQuote());
  const [busy, setBusy] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState(new Date(Date.now() + 24 * 60 * 60 * 1000));
  const [note, setNote] = useState("");

  const ordered = useMemo(() => orderTasks(tasks), [tasks]);

  // The suggested task (first in the list) starts out selected.
  useEffect(() => {
    getTasks().then((t) => {
      setTasks(t);
      setSelectedId(orderTasks(t)[0]?.id ?? null);
    });
  }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // Only send people to the picker when Screen Time is definitely refused.
      // Right after launch iOS can say "not determined" for a moment.
      if (await screenTimeDenied()) {
        console.log("start: Screen Time denied, opening the picker");
        return router.replace("/select");
      }
      const result = await startSession(goal, selectedId ?? undefined, source === "tag" ? "tag" : "app");
      if (result === "no-selection") {
        console.log("start: no saved app selection, opening the picker");
        return router.replace("/select");
      }
      console.log("start: session started", { goal, taskId: selectedId });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/");
    } catch (e) {
      console.warn("Could not start session", e);
      setBusy(false);
    }
  };

  const closeForm = () => {
    setAdding(false);
    setTitle("");
    setHasDeadline(false);
    setNote("");
  };

  const saveTask = async () => {
    const name = title.trim();
    if (!name) return setNote("Give the task a name.");
    const deadline = hasDeadline ? deadlineDate.getTime() : null;
    if (deadline !== null && deadline <= Date.now()) return setNote("That time has already passed.");

    const remind = deadline ? await ensureNotificationPermission() : false;
    const task = await addTask(name, deadline, remind);
    track("Task Created", { hasDeadline: deadline !== null });
    setTasks(await getTasks());
    setSelectedId(task.id);
    setAdding(false);
    setTitle("");
    setHasDeadline(false);
    setNote(deadline && !remind ? "Reminders are off. You can turn them on in Settings." : "");
  };

  const markDone = async (id: string) => {
    await completeTask(id);
    track("Task Completed");
    const next = await getTasks();
    setTasks(next);
    if (selectedId === id) setSelectedId(orderTasks(next)[0]?.id ?? null);
  };

  const confirmDelete = (task: Task) => {
    Alert.alert("Delete task?", task.title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteTask(task.id);
          const next = await getTasks();
          setTasks(next);
          if (selectedId === task.id) setSelectedId(orderTasks(next)[0]?.id ?? null);
        },
      },
    ]);
  };

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          title: "New Session",
          headerLargeTitle: true,
          headerBackVisible: false,
          headerLeft: () => (
            <Pressable onPress={() => router.replace("/")} hitSlop={12}>
              <Text style={[styles.headerBtn, { color: hex.accent }]}>Cancel</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={styles.flex}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* A line to get you going */}
        <Text style={styles.quote}>“{quote}”</Text>

        {/* Task list */}
        {ordered.length > 0 && (
          <Group
            title="Focus on"
            footer="Tap a task to attach it to this session. Touch and hold to delete."
          >
            {ordered.map((t, i) => {
              const info = dueInfo(t);
              const selected = t.id === selectedId;
              const urgent = info.tone === "late" || info.tone === "soon";
              return (
                <Row
                  key={t.id}
                  title={t.title}
                  subtitle={i === 0 ? `Suggested · ${info.text}` : info.text}
                  onPress={() => setSelectedId(selected ? null : t.id)}
                  onLongPress={() => confirmDelete(t)}
                  left={
                    <SymbolView
                      name={selected ? "checkmark.circle.fill" : "circle"}
                      size={24}
                      tintColor={selected ? hex.accent : hex.chevron}
                    />
                  }
                  right={
                    <Pressable onPress={() => markDone(t.id)} hitSlop={10}>
                      <Text
                        style={[
                          styles.smallLink,
                          { color: urgent ? (info.tone === "late" ? colors.bad : colors.warn) : hex.accent },
                        ]}
                      >
                        Done
                      </Text>
                    </Pressable>
                  }
                />
              );
            })}
          </Group>
        )}

        {/* A clear button to add a task */}
        {!adding && (
          <View style={ordered.length > 0 ? styles.addWrap : styles.addWrapFirst}>
            {ordered.length === 0 && (
              <Text style={styles.empty}>
                Add something you’re working on, or skip this and just pick a time.
              </Text>
            )}
            <Button label="＋  Add task" kind="tinted" onPress={() => setAdding(true)} />
          </View>
        )}

        {!adding && !!note && <Text style={styles.note}>{note}</Text>}

        {/* New task form */}
        {adding && (
          <>
            <Group title="New task" footer={note || undefined}>
              <Pad style={styles.inputPad}>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. SAT practice test"
                  placeholderTextColor={colors.tertiary}
                  maxLength={60}
                  style={styles.input}
                  autoFocus
                />
              </Pad>
              <Row
                title="Deadline"
                right={<Switch value={hasDeadline} onValueChange={setHasDeadline} />}
              />
              {hasDeadline && (
                <View style={styles.calendar}>
                  {/* Apple's own calendar. If it looks clipped or too tall, change this height. */}
                  <Host style={{ height: 400 }}>
                    <DatePicker
                      title="Deadline"
                      selection={deadlineDate}
                      displayedComponents={["date", "hourAndMinute"]}
                      onDateChange={setDeadlineDate}
                      modifiers={[datePickerStyle("graphical")]}
                    />
                  </Host>
                </View>
              )}
            </Group>

            <View style={styles.formButtons}>
              <Button label="Cancel" kind="tinted" onPress={closeForm} style={styles.half} />
              <Button label="Add task" onPress={saveTask} style={styles.half} />
            </View>
          </>
        )}

        <Group
          title="Goal"
          footer="Stop early and you lose the minutes you missed. Keep going past your goal and you earn every minute."
        >
          <Pad>
            <Segmented options={OPTIONS} value={goal} onChange={setGoal} />
          </Pad>
        </Group>
      </ScrollView>

      <View style={[styles.footerBar, { paddingBottom: insets.bottom + 8 }]}>
        <Button label={`Start ${formatDuration(goal)} session`} onPress={start} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  headerBtn: { fontSize: 17 },
  quote: { color: colors.secondary, fontSize: 17, lineHeight: 24, fontStyle: "italic", textAlign: "center", marginTop: 8, paddingHorizontal: 12 },
  smallLink: { fontSize: 15, fontWeight: "600" },
  inputPad: { paddingVertical: 12 },
  input: { color: colors.label, fontSize: 17, padding: 0 },
  calendar: { paddingHorizontal: 8 },
  addWrap: { marginTop: 14 },
  addWrapFirst: { marginTop: 12 },
  empty: { color: colors.secondary, fontSize: 15, lineHeight: 21, marginBottom: 12, marginHorizontal: 4 },
  formButtons: { flexDirection: "row", gap: 10, marginTop: 14 },
  half: { flex: 1 },
  note: { color: colors.warn, fontSize: 13, marginHorizontal: 16, marginTop: 8 },
  footerBar: { paddingHorizontal: 16, paddingTop: 10 },
});