import { Stack } from "expo-router";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { initAnalytics } from "../lib/analytics";
import { colors } from "../lib/theme";

export default function RootLayout() {
  const dark = useColorScheme() === "dark";
  const bg = dark ? "#000000" : "#F2F2F7"; // iOS grouped background
  const text = dark ? "#FFFFFF" : "#000000";

  // Start Amplitude once, as early as possible.
  useEffect(() => {
    initAnalytics();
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
    />
  );
}