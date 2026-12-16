import { Stack } from "expo-router";
import { useEffect } from "react";
import { AppState, useColorScheme } from "react-native";
import { initAnalytics } from "../lib/analytics";
import { syncLiveActivity } from "../lib/rules";
import { colors } from "../lib/theme";

// Start Amplitude as soon as the app loads, before any screen runs. (A useEffect
// in this component runs AFTER the screens' own effects, so early events were lost.)
initAnalytics();

export default function RootLayout() {
  const dark = useColorScheme() === "dark";
  const bg = dark ? "#000000" : "#F2F2F7"; // iOS grouped background
  const text = dark ? "#FFFFFF" : "#000000";

  // Every time Chip comes to the front, make sure the lock screen timer is
  // showing (people can swipe it away, and iOS won't let us stop that).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") syncLiveActivity().catch(() => {});
    });
    return () => sub.remove();
  }, []);

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: bg },
        headerLargeStyle: { backgroundColor: bg },
        headerTitleStyle: { color: text },
        headerLargeTitleStyle: { color: text },
        headerTintColor: dark ? "#F2B544" : "#14304A",
      }}
    >
      {/* The title is what the back button of the next screen says */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Back" }} />
    </Stack>
  );
}