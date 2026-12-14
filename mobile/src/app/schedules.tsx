import { Stack } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button, Group, Pad, Row } from "../components/ui";
import { fmtClock } from "../lib/format";
import {
  MIN_LOCK_MIN,
  Schedule,
  addSchedule,
  deleteSchedule,
  durationMin,
  getSchedules,
  setScheduleEnabled,
} from "../lib/schedules";
import { getSelection } from "../lib/blocking";
import { colors } from "../lib/theme";

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"]; // index + 1 = Apple weekday
const dayText = (days: number[]) =>
  days.length === 7
    ? "Every day"
    : [...days]
        .sort()
        .map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d - 1])
        .join(" ");

// A time that moves in 15-minute steps.
function TimeStepper({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const step = (n: number) => onChange((value + n * 15 + 1440) % 1440);
  return (
    <Row
      title={label}
      right={
        <View style={styles.stepper}>
          <Pressable onPress={() => step(-1)} hitSlop={8} style={styles.stepBtn}>
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.time}>{fmtClock(value)}</Text>
          <Pressable onPress={() => step(1)} hitSlop={8} style={styles.stepBtn}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
      }
    />
  );
}

export default function Schedules() {
  const [list, setList] = useState<Schedule[]>([]);
  const [hasApps, setHasApps] = useState(true);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [days, setDays] = useState<number[]>([2, 3, 4, 5, 6]);
  const [startMin, setStartMin] = useState(9 * 60);
  const [endMin, setEndMin] = useState(11 * 60);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    getSchedules().then(setList);
    getSelection().then((t) => setHasApps(!!t));
  }, []);
  useFocusEffect(load);

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  const save = async () => {
    const lock = durationMin({ startMin, endMin });
    if (days.length === 0) return setNote("Pick at least one day.");
    if (lock < MIN_LOCK_MIN) return setNote(`A lock has to be at least ${MIN_LOCK_MIN} minutes long.`);
    await addSchedule({ name: name.trim() || "Scheduled lock", days, startMin, endMin });
    setAdding(false);
    setName("");
    setNote("");
    load();
  };

  const confirmDelete = (s: Schedule) =>
    Alert.alert("Delete schedule?", s.name, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteSchedule(s.id);
          load();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: "Schedules", headerLargeTitle: true }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!hasApps && (
          <Text style={styles.warn}>Choose the apps to block first (Settings, then Choose apps). Schedules lock those apps.</Text>
        )}

        {list.length > 0 && (
          <Group footer="Locks start and end on their own. To end one early you have to roll a task. Touch and hold to delete.">
            {list.map((s) => (
              <Row
                key={s.id}
                title={s.name}
                subtitle={`${dayText(s.days)} · ${fmtClock(s.startMin)} – ${fmtClock(s.endMin)}`}
                onLongPress={() => confirmDelete(s)}
                right={
                  <Switch
                    value={s.enabled}
                    onValueChange={async (v) => {
                      await setScheduleEnabled(s.id, v);
                      load();
                    }}
                  />
                }
              />
            ))}
          </Group>
        )}

        {list.length === 0 && !adding && (
          <Text style={styles.empty}>No schedules yet. Add one to lock your apps automatically, like during study hours or before bed.</Text>
        )}

        {!adding ? (
          <View style={styles.addWrap}>
            <Button label="＋  Add schedule" kind="tinted" onPress={() => setAdding(true)} />
          </View>
        ) : (
          <>
            <Group title="New schedule" footer={note || undefined}>
              <Pad>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Name, e.g. Study time"
                  placeholderTextColor={colors.tertiary}
                  maxLength={30}
                  style={styles.input}
                />
              </Pad>
              <Pad>
                <View style={styles.days}>
                  {DAY_LABELS.map((l, i) => {
                    const on = days.includes(i + 1);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => toggleDay(i + 1)}
                        style={[styles.day, on && { backgroundColor: colors.accent }]}
                      >
                        <Text style={[styles.dayText, on && { color: colors.onAccent }]}>{l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Pad>
              <TimeStepper label="Starts" value={startMin} onChange={setStartMin} />
              <TimeStepper label="Ends" value={endMin} onChange={setEndMin} />
            </Group>
            <View style={styles.formButtons}>
              <Button label="Cancel" kind="tinted" onPress={() => { setAdding(false); setNote(""); }} style={styles.half} />
              <Button label="Save" onPress={save} style={styles.half} />
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  warn: { color: colors.warn, fontSize: 15, marginTop: 12, lineHeight: 21 },
  empty: { color: colors.secondary, fontSize: 16, lineHeight: 23, marginTop: 24, textAlign: "center" },
  addWrap: { marginTop: 20 },
  input: { color: colors.label, fontSize: 17, padding: 0 },
  days: { flexDirection: "row", justifyContent: "space-between" },
  day: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  dayText: { color: colors.label, fontSize: 15, fontWeight: "600" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  stepText: { color: colors.label, fontSize: 20, fontWeight: "600" },
  time: { color: colors.label, fontSize: 17, minWidth: 78, textAlign: "center" },
  formButtons: { flexDirection: "row", gap: 10, marginTop: 14 },
  half: { flex: 1 },
});
