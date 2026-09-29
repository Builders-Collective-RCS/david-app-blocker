import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NfcManager, { NfcTech } from "react-native-nfc-manager";

const TAG_KEY = "chip:tagId";
const BLOCKED_KEY = "chip:blocked";

const THEMES = {
  blocked: {
    bg: "#14304A",
    ink: "#F3EBDD",
    muted: "#9DB4C8",
    disc: "#1E4467",
    accent: "#F2B544",
    title: "Apps are blocked",
  },
  open: {
    bg: "#F3EBDD",
    ink: "#14304A",
    muted: "#6B7F91",
    disc: "#E4D9C4",
    accent: "#14304A",
    title: "Apps are open",
  },
} as const;

// Reads the tag's unique ID. Shows the iOS "Ready to Scan" sheet while waiting.
async function readTagId(): Promise<string | null> {
  try {
    await NfcManager.requestTechnology(NfcTech.MifareIOS, {
      alertMessage: "Hold your Chip near the top of your iPhone",
    });
    const tag = await NfcManager.getTag();
    return tag?.id ?? null;
  } catch {
    return null; // cancelled or timed out
  } finally {
    NfcManager.cancelTechnologyRequest().catch(() => {});
  }
}

export default function Index() {
  const [blocked, setBlocked] = useState(true);
  const [message, setMessage] = useState("Tap your Chip to your phone.");
  const [ready, setReady] = useState(false);
  const scanning = useRef(false);
  const t = blocked ? THEMES.blocked : THEMES.open;

  // Load saved state and start the NFC manager once.
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(BLOCKED_KEY);
      if (saved !== null) setBlocked(saved === "true");
      const supported = await NfcManager.isSupported();
      if (!supported) {
        setMessage("This iPhone can't read NFC tags.");
        return;
      }
      await NfcManager.start();
      setReady(true);
    })();
  }, []);

  const scan = useCallback(async () => {
    if (scanning.current) return;
    scanning.current = true;
    try {
      const id = await readTagId();
      if (!id) {
        setMessage("Scan cancelled. Tap the circle to try again.");
        return;
      }

      const savedId = await AsyncStorage.getItem(TAG_KEY);
      if (!savedId) {
        // First scan: this tag becomes your key.
        await AsyncStorage.setItem(TAG_KEY, id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setMessage("Chip saved. Tap it again to unlock.");
        return;
      }

      if (id !== savedId) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setMessage("That's not your Chip.");
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setBlocked((prev) => {
        const next = !prev;
        AsyncStorage.setItem(BLOCKED_KEY, String(next));
        // TODO: turn real app blocking on/off here (react-native-device-activity)
        return next;
      });
      setMessage("Tap your Chip to your phone.");
    } finally {
      scanning.current = false;
    }
  }, []);

  // Start a scan when the app opens or comes back to the foreground.
  useEffect(() => {
    if (!ready) return;
    scan();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") scan();
    });
    return () => sub.remove();
  }, [ready, scan]);

  // Long-press the name to forget the saved Chip.
  const forgetChip = async () => {
    await AsyncStorage.removeItem(TAG_KEY);
    setMessage("Chip forgotten. Scan a new one to save it.");
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Pressable onLongPress={forgetChip}>
        <Text style={[styles.brand, { color: t.muted }]}>Chip</Text>
      </Pressable>

      <View style={styles.center}>
        <Pressable
          onPress={scan}
          style={[styles.disc, { backgroundColor: t.disc }]}
        >
          <MaterialCommunityIcons
            name={blocked ? "chip" : "lock-open-variant-outline"}
            size={88}
            color={t.accent}
          />
        </Pressable>

        <Text style={[styles.title, { color: t.ink }]}>{t.title}</Text>
        <Text style={[styles.body, { color: t.muted }]}>{message}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 28, paddingBottom: 16 },
  brand: { fontSize: 17, fontWeight: "700", letterSpacing: 0.5, marginTop: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  disc: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 36,
  },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -0.8 },
  body: {
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 280,
  },
});