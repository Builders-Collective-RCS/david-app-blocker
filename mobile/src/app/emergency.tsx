// UPDATED: src/app/emergency.tsx (replace the whole file)
import * as Haptics from "expo-haptics";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { emergencyAvailable, resetEmergency, runEmergencyUnlock } from "../lib/emergency";
import { Session, formatDuration } from "../lib/sessions";
import { colors } from "../lib/theme";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const MESSAGES: Record<string, string> = {
  cancelled: "Cancelled. Your session is still running.",
  used: "You’ve already used today’s emergency unlock.",
  unavailable: "Set up Face ID or a passcode on this iPhone to use this.",
  "no-session": "There’s no session running.",
};

export default function Emergency() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    emergencyAvailable().then(setAvailable);
  }, []);

  const unlock = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await runEmergencyUnlock();
      if (r.status === "ok") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setResult(r.session);
      } else {
        setMessage(MESSAGES[r.status]);
        if (r.status === "used") setAvailable(false);
      }
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.label}>Emergency unlock used</Text>
          <Text style={[styles.score, { color: result.score >= 0 ? colors.good : colors.bad }]}>
            {signed(result.score)}
          </Text>
          <Text style={styles.body}>
            You focused for {formatDuration(result.durationMin)}. Your next emergency unlock is available tomorrow.
          </Text>
        </View>
        <View style={{ paddingBottom: insets.bottom + 8 }}>
          <Button label="Done" onPress={() => router.replace("/")} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "Emergency Unlock", headerBackTitle: "Back" }} />

      <View style={styles.center}>
        <Text style={styles.body}>
          For when you can’t reach your Chip. You get one per day, it doesn’t carry over, and it counts as stopping
          your session early.
        </Text>
        {available === false && (
          <Text style={[styles.note, { color: colors.bad }]}>Already used today. It comes back at midnight.</Text>
        )}
        {!!message && <Text style={styles.note}>{message}</Text>}
      </View>

      <View style={{ paddingBottom: insets.bottom + 8 }}>
        <Button label="Unlock with Face ID" onPress={unlock} disabled={available === false || busy} />
        <Button label="Keep going" kind="plain" onPress={() => router.replace("/")} style={{ marginTop: 6 }} />
        {__DEV__ && (
          <Button
            label="Reset limit (development only)"
            kind="plain"
            onPress={async () => {
              await resetEmergency();
              setAvailable(true);
              setMessage("");
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { color: colors.secondary, fontSize: 15, fontWeight: "600", marginBottom: 10 },
  score: { fontSize: 72, fontWeight: "700" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", maxWidth: 320 },
  note: { color: colors.warn, fontSize: 16, textAlign: "center", marginTop: 18, maxWidth: 300 },
});