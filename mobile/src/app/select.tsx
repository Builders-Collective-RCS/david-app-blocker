// Put this at src/app/select.tsx, next to index.tsx.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DeviceActivity from "react-native-device-activity";
import { getSelection, saveSelection } from "../lib/blocking";

export default function Select() {
  const router = useRouter();
  const [selection, setSelection] = useState<string | null>(null);

  useEffect(() => {
    DeviceActivity.requestAuthorization(); // asks for Screen Time access the first time
    getSelection().then(setSelection);
  }, []);

  const save = async () => {
    if (selection) await saveSelection(selection);
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Text style={styles.title}>Choose apps to block</Text>
      <Text style={styles.body}>
        These are the apps your Chip locks and unlocks.
      </Text>

      <View style={styles.picker}>
        <DeviceActivity.DeviceActivitySelectionView
          style={styles.flex}
          familyActivitySelection={selection}
          onSelectionChange={(e) =>
            setSelection(e.nativeEvent.familyActivitySelection)
          }
        />
      </View>

      <Pressable
        onPress={save}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1 }]}
      >
        <Text style={styles.buttonText}>Save</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: "#14304A", paddingHorizontal: 20, paddingBottom: 16 },
  title: { color: "#F3EBDD", fontSize: 28, fontWeight: "800", letterSpacing: -0.5, marginTop: 12 },
  body: { color: "#9DB4C8", fontSize: 16, marginTop: 6, marginBottom: 14 },
  picker: { flex: 1, borderRadius: 16, overflow: "hidden", backgroundColor: "#F3EBDD" },
  button: { backgroundColor: "#F2B544", borderRadius: 18, paddingVertical: 18, alignItems: "center", marginTop: 14 },
  buttonText: { color: "#14304A", fontSize: 17, fontWeight: "700" },
});