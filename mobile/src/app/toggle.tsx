// Put this at src/app/toggle.tsx, next to index.tsx.
// Opening chip://toggle lands here, flips blocking, then goes to the home screen.
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { toggleBlocking } from "../lib/blocking";

export default function Toggle() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      let result: "ok" | "no-selection" | "error" = "error";
      try {
        result = await toggleBlocking();
      } catch (e) {
        console.warn("Chip toggle failed", e);
      }

      if (result === "ok") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/");
      } else if (result === "no-selection") {
        // Nothing to block yet, so send them to pick apps first.
        router.replace("/select");
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        router.replace("/");
      }
    })();
  }, [router]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator color="#F3EBDD" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#14304A",
  },
});