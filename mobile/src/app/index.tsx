// Replace src/app/index.tsx with this.
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getBlocked } from "../lib/blocking";

const THEMES = {
  blocked: {
    bg: "#14304A",
    ink: "#F3EBDD",
    muted: "#9DB4C8",
    disc: "#1E4467",
    accent: "#F2B544",
    title: "Apps are blocked",
    body: "Tap your Chip to your phone to unlock them.",
  },
  open: {
    bg: "#F3EBDD",
    ink: "#14304A",
    muted: "#6B7F91",
    disc: "#E4D9C4",
    accent: "#14304A",
    title: "Apps are open",
    body: "Tap your Chip to your phone to block them again.",
  },
} as const;

export default function Index() {
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  const t = blocked ? THEMES.blocked : THEMES.open;

  // Re-read the state every time this screen comes into view,
  // including after the Shortcut opens chip://toggle and sends us back here.
  useFocusEffect(
    useCallback(() => {
      getBlocked().then(setBlocked);
    }, []),
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Text style={[styles.brand, { color: t.muted }]}>Chip</Text>

      <View style={styles.center}>
        <View style={[styles.disc, { backgroundColor: t.disc }]}>
          <MaterialCommunityIcons
            name={blocked ? "chip" : "lock-open-variant-outline"}
            size={88}
            color={t.accent}
          />
        </View>
        <Text style={[styles.title, { color: t.ink }]}>{t.title}</Text>
        <Text style={[styles.body, { color: t.muted }]}>{t.body}</Text>
      </View>

      <Pressable
        onPress={() => router.push("/select")}
        style={({ pressed }) => [
          styles.button,
          { borderColor: t.muted, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={[styles.buttonText, { color: t.ink }]}>Choose apps</Text>
      </Pressable>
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
  body: { fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 10, maxWidth: 280 },
  button: { borderWidth: 1.5, borderRadius: 18, paddingVertical: 16, alignItems: "center" },
  buttonText: { fontSize: 17, fontWeight: "700" },
});