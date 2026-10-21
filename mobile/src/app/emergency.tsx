import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  emergencyAvailable,
  resetEmergency,
  runEmergencyUnlock,
} from "../lib/emergency";
import { Session, formatDuration } from "../lib/sessions";
import { palette } from "../lib/theme";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const MESSAGES: Record<string, string> = {
  cancelled: "Cancelled. Your session is still running.",
  used: "You've already used today's emergency unlock.",
  unavailable: "Set up Face ID or a passcode on this iPhone to use this.",
  "no-session": "There's no session running.",
};

export default function Emergency() {
  const router = useRouter();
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
      <SafeAreaView style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.label}>Emergency unlock used</Text>
          <Text
            style={[styles.score, { color: result.score >= 0 ? palette.good : palette.bad }]}
          >
            {signed(result.score)}
          </Text>
          <Text style={styles.body}>
            You focused for {formatDuration(result.durationMin)}. Your next
            emergency unlock is available tomorrow.
          </Text>
        </View>
        <Pressable onPress={() => router.replace("/")} style={styles.primary}>
          <Text style={styles.primaryText}>Done</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.center}>
        <Text style={styles.title}>Emergency unlock</Text>
        <Text style={styles.body}>
          For when you can't reach your Chip. You get one per day, it doesn't
          carry over, and it counts as stopping your session early.
        </Text>
        {available === false && (
          <Text style={[styles.note, { color: palette.bad }]}>
            Already used today. It comes back at midnight.
          </Text>
        )}
        {!!message && <Text style={styles.note}>{message}</Text>}
      </View>

      <Pressable
        onPress={unlock}
        disabled={available === false || busy}
        style={[styles.primary, { opacity: available === false || busy ? 0.45 : 1 }]}
      >
        <Text style={styles.primaryText}>Unlock with Face ID</Text>
      </Pressable>
      <Pressable onPress={() => router.replace("/")} style={styles.secondary}>
        <Text style={styles.secondaryText}>Keep going</Text>
      </Pressable>

      {__DEV__ && (
        <Pressable
          onPress={async () => {
            await resetEmergency();
            setAvailable(true);
            setMessage("");
          }}
        >
          <Text style={styles.dev}>Reset limit (dev only)</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.navy, paddingHorizontal: 28, paddingBottom: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { color: palette.mutedBlue, fontSize: 16, fontWeight: "700", letterSpacing: 0.4, marginBottom: 14 },
  title: { color: palette.sand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8, textAlign: "center" },
  score: { fontSize: 72, fontWeight: "800", letterSpacing: -2 },
  body: { color: palette.mutedBlue, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 310 },
  note: { color: palette.amber, fontSize: 16, textAlign: "center", marginTop: 18, maxWidth: 300 },
  primary: { backgroundColor: palette.amber, borderRadius: 18, paddingVertical: 18, alignItems: "center" },
  primaryText: { color: palette.navy, fontSize: 17, fontWeight: "700" },
  secondary: { paddingVertical: 18, alignItems: "center", marginTop: 8 },
  secondaryText: { color: palette.sand, fontSize: 17, fontWeight: "600" },
  dev: { color: palette.mutedBlue, fontSize: 13, textAlign: "center", paddingBottom: 4 },
});