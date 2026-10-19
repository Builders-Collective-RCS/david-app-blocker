import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { getBlocked, getSelection, setBlocked } from "../lib/blocking";
import { getActive } from "../lib/sessions";
import { palette } from "../lib/theme";

export default function Toggle() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        if (!(await getSelection())) return router.replace("/select");

        if (await getActive()) return router.replace("/stop");

        // Blocked but no session record (stale state): just clear it.
        if (await getBlocked()) await setBlocked(false);

        router.replace("/start");
      } catch (e) {
        console.warn("Chip toggle failed", e);
        router.replace("/");
      }
    })();
  }, [router]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator color={palette.sand} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.navy,
  },
});