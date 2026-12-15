import { Stack } from "expo-router";
import { useColorScheme } from "react-native";
import { initAnalytics } from "../lib/analytics";
import { colors } from "../lib/theme";
import { updateDummyWidget } from "../widgets/DummyWidget";
import { showNyeLiveActivity } from "../widgets/NyeLiveActivity";

// Start Amplitude as soon as the app loads, before any screen runs. (A useEffect
// in this component runs AFTER the screens' own effects, so early events were lost.)
initAnalytics();

// Test widget: show the time Chip was last opened on the home screen widget.
updateDummyWidget();

// Test Live Activity: a New Year's countdown on the lock screen.
showNyeLiveActivity();

export default function RootLayout() {
  const dark = useColorScheme() === "dark";
  const bg = dark ? "#000000" : "#F2F2F7"; // iOS grouped background
  const text = dark ? "#FFFFFF" : "#000000";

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
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}