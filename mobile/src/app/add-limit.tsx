// Add ONE app to the per-app limits list. Pick a single app, give it a name.
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import * as DeviceActivity from "react-native-device-activity";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { track } from "../lib/analytics";
import { MAX_LIMIT_APPS, addAppLimit } from "../lib/limits";
import { selectionCounts } from "../lib/screentime";
import { colors } from "../lib/theme";

export default function AddLimit() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const [approved, setApproved] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [selection, setSelection] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const status = await Promise.resolve(DeviceActivity.getAuthorizationStatus());
      setApproved(status === DeviceActivity.AuthorizationStatus.approved);
    })();
  }, []);

  const allow = async () => {
    try {
      await DeviceActivity.requestAuthorization();
    } catch (e) {
      console.warn("Screen Time request failed", e);
    }
    const status = await Promise.resolve(DeviceActivity.getAuthorizationStatus());
    setApproved(status === DeviceActivity.AuthorizationStatus.approved);
  };

  const save = async () => {
    if (busy) return;
    setNote("");
    if (!name.trim()) return setNote("Give it a name, like Instagram. iOS hides app names from Chip.");
    if (!selection) return setNote("Pick the app first.");

    // One app at a time, so each app can have its own limit.
    const counts = selectionCounts(selection);
    if (__DEV__) console.log("[add-limit] selection counts:", counts, "token length:", selection.length);
    if (counts && (counts.apps !== 1 || counts.categories > 0 || counts.websites > 0)) {
      return setNote(
        counts.apps === 0
          ? "Pick an app from the list first."
          : "You picked more than one app. Tap the extras to deselect them so only one is checked, then press Add.",
      );
    }

    setBusy(true);
    try {
      const result = await addAppLimit(name, selection);
      if (result === "full") return setNote(`You can limit up to ${MAX_LIMIT_APPS} apps.`);
      track("App Limit Added");
      router.back();
    } catch (e) {
      console.warn("Could not add the limit", e);
      setNote("Something went wrong adding that app. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (approved === false) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "Add an App", headerBackTitle: "Back" }} />
        <View style={styles.center}>
          <Text style={styles.title}>Allow Screen Time access</Text>
          <Text style={styles.body}>Chip needs Screen Time access to limit an app. iOS will ask for permission next.</Text>
        </View>
        <View style={{ paddingBottom: insets.bottom + 8 }}>
          <Button label="Continue" onPress={allow} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "Add an App",
          headerBackTitle: "Back",
        }}
      />
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Name, e.g. Instagram"
        placeholderTextColor={colors.tertiary}
        maxLength={24}
        style={styles.input}
      />
      <Text style={styles.sub}>Then check ONE app below. If you check several, Chip can’t tell which one you meant.</Text>
      {!!note && <Text style={styles.note}>{note}</Text>}
      <View style={[styles.picker, { minHeight: Math.max(320, screenH * 0.45) }]}>
        {approved && (
          <DeviceActivity.DeviceActivitySelectionView
            style={styles.native}
            familyActivitySelection={selection}
            onSelectionChange={(e) => setSelection(e.nativeEvent.familyActivitySelection)}
          />
        )}
      </View>
      <View style={{ paddingTop: 10, paddingBottom: insets.bottom + 8 }}>
        <Button label={busy ? "Adding…" : "Add app"} onPress={() => { Keyboard.dismiss(); save(); }} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  native: { width: "100%", flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { color: colors.label, fontSize: 28, fontWeight: "700", textAlign: "center" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 24, textAlign: "center", marginTop: 12, maxWidth: 330 },
  input: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderCurve: "continuous",
    padding: 14,
    marginTop: 12,
    color: colors.label,
    fontSize: 17,
  },
  sub: { color: colors.secondary, fontSize: 15, marginVertical: 12 },
  note: { color: colors.warn, fontSize: 14, lineHeight: 20, marginBottom: 10 },
  picker: { flex: 1, borderRadius: 16, borderCurve: "continuous", overflow: "hidden" },
});