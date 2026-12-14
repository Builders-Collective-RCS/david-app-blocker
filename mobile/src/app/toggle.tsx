// UPDATED: src/app/toggle.tsx (replace the whole file)
// chip://toggle lands here. Not in a session -> goal screen.
// In a session -> "Stop this session?" prompt.
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { getBlocked, getSelection, setBlocked } from "../lib/blocking";
import { activeScheduleNow } from "../lib/schedules";
import { getActive } from "../lib/sessions";
import { colors } from "../lib/theme";

export default function Toggle() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const selection = await getSelection();
        const active = await getActive();
        const blocked = await getBlocked();

        // Look for this line in the Metro terminal after you scan.
        console.log("toggle:", {
          hasSelection: !!selection,
          hasActiveSession: !!active,
          blockedFlag: blocked,
        });

        if (!selection) return router.replace("/select");

        if (active) return router.replace("/stop");

        // A scheduled lock is running and there is no session: ending it takes a rolled task.
        if (await activeScheduleNow()) {
          return router.replace({ pathname: "/challenge", params: { purpose: "schedule" } });
        }

        // Blocked but no session record (stale state): just clear it.
        if (blocked) {
          console.log("toggle: blocked flag was on with no session record, clearing it");
          await setBlocked(false);
        }

        // "source" tells analytics this session came from the tag.
        router.replace({ pathname: "/start", params: { source: "tag" } });
      } catch (e) {
        console.warn("Chip toggle failed", e);
        router.replace("/");
      }
    })();
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator />
    </View>
  );
}