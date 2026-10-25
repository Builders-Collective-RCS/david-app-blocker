import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DeviceActivity from "react-native-device-activity";
import { getSelection, saveSelection } from "../lib/blocking";
import { palette } from "../lib/theme";

type Access = "checking" | "needs" | "denied" | "ok";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readAccess(): Promise<Access> {
  const status = await Promise.resolve(DeviceActivity.getAuthorizationStatus());
  if (status === DeviceActivity.AuthorizationStatus.approved) return "ok";
  if (status === DeviceActivity.AuthorizationStatus.denied) return "denied";
  return "needs";
}

export default function Select() {
  const router = useRouter();
  const [access, setAccess] = useState<Access>("checking");
  const [selection, setSelection] = useState<string | null>(null);

  useEffect(() => {
    readAccess().then(setAccess);
    getSelection().then(setSelection);
  }, []);

  // Asks iOS for permission. The status can lag behind the answer for a
  // moment, so check a few times before deciding.
  const allow = useCallback(async () => {
    try {
      await DeviceActivity.requestAuthorization();
    } catch (e) {
      console.warn("Screen Time request failed", e);
    }
    for (let i = 0; i < 8; i++) {
      const next = await readAccess();
      if (next !== "needs") return setAccess(next);
      await sleep(500);
    }
    setAccess("needs");
  }, []);

  const save = async () => {
    if (selection) await saveSelection(selection);
    router.back();
  };

  // Explain first, then let iOS show its prompt.
  if (access === "needs" || access === "checking") {
    return (
      <SafeAreaView style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.title}>Allow Screen Time access</Text>
          <Text style={styles.body}>
            Chip uses Apple’s Screen Time to block the apps you choose. iOS
            will ask for permission next. Your app list stays on your iPhone,
            and Chip never sees which apps you pick.
          </Text>
        </View>
        <Pressable
          onPress={allow}
          disabled={access === "checking"}
          style={[styles.primary, { opacity: access === "checking" ? 0.5 : 1 }]}
        >
          <Text style={styles.primaryText}>Continue</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.secondary}>
          <Text style={styles.secondaryText}>Not now</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // The user said no, or turned it off later.
  if (access === "denied") {
    return (
      <SafeAreaView style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Text style={styles.title}>Screen Time access is off</Text>
          <Text style={styles.body}>
            Chip can’t block apps without it. Turn it on in Settings, then come
            back. If it still says off, close and reopen Chip.
          </Text>
        </View>
        <Pressable onPress={() => Linking.openSettings()} style={styles.primary}>
          <Text style={styles.primaryText}>Open Settings</Text>
        </Pressable>
        <Pressable onPress={allow} style={styles.secondary}>
          <Text style={styles.secondaryText}>Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // Approved: show the app picker.
  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Text style={styles.heading}>Choose apps to block</Text>
      <Text style={styles.sub}>These are the apps your Chip locks and unlocks.</Text>

      <View style={styles.picker}>
        <DeviceActivity.DeviceActivitySelectionView
          style={styles.flex}
          familyActivitySelection={selection}
          onSelectionChange={(e) => setSelection(e.nativeEvent.familyActivitySelection)}
        />
      </View>

      <Pressable
        onPress={save}
        style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.85 : 1, marginTop: 14 }]}
      >
        <Text style={styles.primaryText}>Save</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.navy, paddingHorizontal: 24, paddingBottom: 16 },
  center: { flex: 1, justifyContent: "center" },
  title: { color: palette.sand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8 },
  body: { color: palette.mutedBlue, fontSize: 17, lineHeight: 26, marginTop: 14 },
  heading: { color: palette.sand, fontSize: 28, fontWeight: "800", letterSpacing: -0.5, marginTop: 12 },
  sub: { color: palette.mutedBlue, fontSize: 16, marginTop: 6, marginBottom: 14 },
  picker: { flex: 1, borderRadius: 16, overflow: "hidden", backgroundColor: palette.sand },
  primary: { backgroundColor: palette.amber, borderRadius: 18, paddingVertical: 18, alignItems: "center" },
  primaryText: { color: palette.navy, fontSize: 17, fontWeight: "700" },
  secondary: { paddingVertical: 16, alignItems: "center", marginTop: 4 },
  secondaryText: { color: palette.sand, fontSize: 16, fontWeight: "600" },
});