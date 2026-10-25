import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { GOAL_OPTIONS, formatDuration, startSession } from "../lib/sessions";
import { palette } from "../lib/theme";
import { hasScreenTimeAccess } from "@/lib/blocking";

// A 1-minute goal shows up only in development builds, for quick testing.
const OPTIONS = __DEV__ ? [1, ...GOAL_OPTIONS] : GOAL_OPTIONS;

export default function Start() {
  const router = useRouter();
  const [goal, setGoal] = useState(30);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    if (!(await hasScreenTimeAccess())) return router.replace("/select");
    try {
      const result = await startSession(goal);
      if (result === "no-selection") return router.replace("/select");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/");
    } catch (e) {
      console.warn("Could not start session", e);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.top}>
        <Text style={styles.title}>How long do you{"\n"}want to focus?</Text>
        <Text style={styles.body}>
          Stop early and you lose the minutes you missed. Keep going past your
          goal and you earn every minute.
        </Text>

        <View style={styles.grid}>
          {OPTIONS.map((m) => {
            const selected = m === goal;
            return (
              <Pressable
                key={m}
                onPress={() => setGoal(m)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {formatDuration(m)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={start}
        style={({ pressed }) => [styles.button, { opacity: pressed || busy ? 0.8 : 1 }]}
      >
        <Text style={styles.buttonText}>Start session</Text>
      </Pressable>
      <Pressable onPress={() => router.replace("/")} style={styles.cancel}>
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.navy, paddingHorizontal: 28, paddingBottom: 16 },
  top: { flex: 1, justifyContent: "center" },
  title: { color: palette.sand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8, lineHeight: 40 },
  body: { color: palette.mutedBlue, fontSize: 16, lineHeight: 23, marginTop: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 28 },
  chip: {
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 16,
    backgroundColor: palette.navyLight,
  },
  chipSelected: { backgroundColor: palette.amber },
  chipText: { color: palette.sand, fontSize: 17, fontWeight: "700" },
  chipTextSelected: { color: palette.navy },
  button: { backgroundColor: palette.amber, borderRadius: 18, paddingVertical: 18, alignItems: "center" },
  buttonText: { color: palette.navy, fontSize: 17, fontWeight: "700" },
  cancel: { paddingVertical: 14, alignItems: "center" },
  cancelText: { color: palette.mutedBlue, fontSize: 16, fontWeight: "600" },
});