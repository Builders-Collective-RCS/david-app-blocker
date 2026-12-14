// UPDATED: src/app/select.tsx (replace the whole file)
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import * as DeviceActivity from "react-native-device-activity";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { track } from "../lib/analytics";
import { getSelection, saveSelection } from "../lib/blocking";
import { refreshNativeRules } from "../lib/rules";
import { colors, useHex } from "../lib/theme";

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
  const hex = useHex();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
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
      if (next !== "needs") {
        track("Screen Time Permission", { result: next === "ok" ? "allowed" : "denied" });
        return setAccess(next);
      }
      await sleep(500);
    }
    setAccess("needs");
  }, []);

  const save = async () => {
    if (selection) {
      await saveSelection(selection);
      await refreshNativeRules(); // schedules and the daily limit use the new apps
      track("Apps Saved");
    }
    router.back();
  };

  // Explain first, then let iOS show its prompt.
  if (access === "needs" || access === "checking") {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "Screen Time", headerBackTitle: "Back" }} />
        <View style={styles.center}>
          <Text style={styles.title}>Allow Screen Time access</Text>
          <Text style={styles.body}>
            Chip uses Apple’s Screen Time to block the apps you choose. iOS will ask for permission next. Your app
            list stays on your iPhone, and Chip never sees which apps you pick.
          </Text>
        </View>
        <View style={{ paddingBottom: insets.bottom + 8 }}>
          <Button label="Continue" onPress={allow} disabled={access === "checking"} />
          <Button label="Not now" kind="plain" onPress={() => router.back()} style={{ marginTop: 6 }} />
        </View>
      </View>
    );
  }

  // The user said no, or turned it off later.
  if (access === "denied") {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "Screen Time", headerBackTitle: "Back" }} />
        <View style={styles.center}>
          <Text style={styles.title}>Screen Time access is off</Text>
          <Text style={styles.body}>
            Chip can’t block apps without it. Turn it on in Settings, then come back. If it still says off, close and
            reopen Chip.
          </Text>
        </View>
        <View style={{ paddingBottom: insets.bottom + 8 }}>
          <Button label="Open Settings" onPress={() => Linking.openSettings()} />
          <Button label="Try again" kind="plain" onPress={allow} style={{ marginTop: 6 }} />
        </View>
      </View>
    );
  }

  // Approved: show the app picker.
  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "Choose Apps",
          headerBackTitle: "Back",
          headerRight: () => (
            <Pressable onPress={save} hitSlop={12}>
              <Text style={[styles.save, { color: hex.accent }]}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={styles.sub}>These are the apps your Chip locks and unlocks.</Text>
      <View style={[styles.picker, { minHeight: Math.max(320, screenH * 0.6) }]}>
        <DeviceActivity.DeviceActivitySelectionView
          style={styles.native}
          familyActivitySelection={selection}
          onSelectionChange={(e) => setSelection(e.nativeEvent.familyActivitySelection)}
        />
      </View>
      <View style={{ height: insets.bottom + 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  native: { width: "100%", flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { color: colors.label, fontSize: 28, fontWeight: "700", textAlign: "center" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 330 },
  sub: { color: colors.secondary, fontSize: 15, marginVertical: 12 },
  save: { fontSize: 17, fontWeight: "600" },
  picker: { flex: 1, borderRadius: 16, borderCurve: "continuous", overflow: "hidden" },
});